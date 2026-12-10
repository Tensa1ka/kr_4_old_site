package main

import (
	"encoding/json"
	"errors"
	"io"
	"log"
	"mime"
	"net"
	"net/http"
	"net/url"
	"strings"
	"time"
	"unicode/utf8"
)

type app struct {
	store        *store
	catalog      map[string]product
	static       http.Handler
	publicOrigin string
	dummy        passwordDigest
	auth         authLimiter
	events       eventWindow
}

func newApp(s *store, catalog map[string]product, static http.Handler, publicOrigin string) (*app, error) {
	dummy, err := hashPassword("invalid-account-password-placeholder")
	if err != nil {
		return nil, err
	}
	return &app{
		store: s, catalog: catalog, static: static, publicOrigin: publicOrigin,
		dummy: dummy, auth: authLimiter{available: make(chan struct{}, 4)},
	}, nil
}

func (a *app) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("Referrer-Policy", "same-origin")
	w.Header().Set("X-Frame-Options", "DENY")
	origin, secure := a.requestOrigin(r)
	if secure {
		w.Header().Set("Strict-Transport-Security", "max-age=31536000")
	}
	if r.URL.Path != "/api" && !strings.HasPrefix(r.URL.Path, "/api/") {
		a.static.ServeHTTP(w, r)
		return
	}
	w.Header().Set("Cache-Control", "no-store")
	if origin == "" {
		writeError(w, http.StatusForbidden, "Источник запроса не разрешён.")
		return
	}
	site := r.Header.Get("Sec-Fetch-Site")
	if site != "" && site != "same-origin" && site != "none" {
		writeError(w, http.StatusForbidden, "Источник запроса не разрешён.")
		return
	}
	if r.Method == http.MethodPost {
		origins := r.Header.Values("Origin")
		if len(origins) != 1 || normalizeOrigin(origins[0]) != origin {
			writeError(w, http.StatusForbidden, "Источник запроса не разрешён.")
			return
		}
		mediaType, _, err := mime.ParseMediaType(r.Header.Get("Content-Type"))
		if err != nil || mediaType != "application/json" {
			writeError(w, http.StatusUnsupportedMediaType, "Отправьте данные в формате JSON.")
			return
		}
	}
	key := readSessionKey(r, secure)
	now := time.Now().UTC()
	switch r.URL.Path {
	case "/api/events":
		if requireMethod(w, r, http.MethodPost) {
			a.recordEvent(w, r, now)
		}
	case "/api/status":
		if requireMethod(w, r, http.MethodGet) {
			writeJSON(w, http.StatusOK, struct {
				Available bool `json:"available"`
			}{true})
		}
	case "/api/register":
		if requireMethod(w, r, http.MethodPost) {
			a.register(w, r, key, secure, now)
		}
	case "/api/login":
		if requireMethod(w, r, http.MethodPost) {
			a.login(w, r, key, secure, now)
		}
	case "/api/me", "/api/session":
		if requireMethod(w, r, http.MethodGet) {
			person, ok := a.store.personForSession(key, now)
			if !ok && r.URL.Path == "/api/session" {
				writeJSON(w, http.StatusOK, struct {
					User *user `json:"user"`
				}{})
				return
			}
			if !ok {
				writeError(w, http.StatusUnauthorized, "Войдите в личный кабинет.")
				return
			}
			writeJSON(w, http.StatusOK, userResponse{person})
		}
	case "/api/logout":
		if requireMethod(w, r, http.MethodPost) {
			if err := a.store.endSession(key); err != nil {
				serverError(w, err)
				return
			}
			writeSessionCookie(w, "", secure, now)
			log.Println("storefront event=logout")
			w.WriteHeader(http.StatusNoContent)
		}
	case "/api/quote":
		if requireMethod(w, r, http.MethodPost) {
			a.quote(w, r)
		}
	case "/api/orders":
		switch r.Method {
		case http.MethodGet:
			orders, err := a.store.listOrders(key, now)
			if err != nil {
				writeError(w, http.StatusUnauthorized, "Войдите в личный кабинет.")
				return
			}
			writeJSON(w, http.StatusOK, struct {
				Orders []order `json:"orders"`
			}{orders})
		case http.MethodPost:
			a.submitOrder(w, r, key, now)
		default:
			requireMethod(w, r, http.MethodGet, http.MethodPost)
		}
	default:
		writeError(w, http.StatusNotFound, "Страница не найдена.")
	}
}

func normalizeOrigin(origin string) string {
	u, err := url.Parse(origin)
	if err != nil || (u.Scheme != "https" && u.Scheme != "http") || u.Hostname() == "" ||
		u.User != nil || u.Path != "" || u.RawQuery != "" || u.ForceQuery || u.Fragment != "" || strings.ContainsAny(origin, "?#") {
		return ""
	}
	host := strings.ToLower(u.Host)
	if (u.Scheme == "http" && u.Port() == "80") || (u.Scheme == "https" && u.Port() == "443") {
		host = strings.TrimSuffix(host, ":"+u.Port())
	}
	return u.Scheme + "://" + host
}

func (a *app) requestOrigin(r *http.Request) (string, bool) {
	if a.publicOrigin != "" {
		if normalizeOrigin("https://"+r.Host) != a.publicOrigin {
			return "", false
		}
		return a.publicOrigin, true
	}
	scheme := "http"
	if r.TLS != nil {
		scheme = "https"
	}
	origin := normalizeOrigin(scheme + "://" + r.Host)
	uri, err := url.Parse(origin)
	if origin == "" || err != nil {
		return "", false
	}
	host := uri.Hostname()
	if host != "localhost" && !net.ParseIP(host).IsLoopback() {
		return "", false
	}
	return origin, r.TLS != nil
}

func requireMethod(w http.ResponseWriter, r *http.Request, methods ...string) bool {
	for _, method := range methods {
		if r.Method == method {
			return true
		}
	}
	w.Header().Set("Allow", strings.Join(methods, ", "))
	writeError(w, http.StatusMethodNotAllowed, "Этот метод запроса не поддерживается.")
	return false
}

func decodeJSON(w http.ResponseWriter, r *http.Request, dest any) bool {
	decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, 32<<10))
	decoder.DisallowUnknownFields()
	err := decoder.Decode(dest)
	if err == nil {
		err = decoder.Decode(new(any))
		if err == io.EOF {
			return true
		}
	}
	var limit *http.MaxBytesError
	if errors.As(err, &limit) {
		writeError(w, http.StatusRequestEntityTooLarge, "Запрос слишком большой.")
	} else {
		writeError(w, http.StatusBadRequest, "Проверьте данные запроса.")
	}
	return false
}

func writeJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}

func writeError(w http.ResponseWriter, status int, message string) {
	writeJSON(w, status, struct {
		Error string `json:"error"`
	}{message})
}

func serverError(w http.ResponseWriter, err error) {
	log.Printf("storefront operation failed: %v", err)
	writeError(w, http.StatusInternalServerError, "Сервис временно недоступен. Повторите попытку позже.")
}

type credentials struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

type userResponse struct {
	User user `json:"user"`
}

func (a *app) allowAuth(w http.ResponseWriter, email string, now time.Time) bool {
	if a.auth.acquire(email, now) {
		return true
	}
	w.Header().Set("Retry-After", "60")
	writeError(w, http.StatusTooManyRequests, "Слишком много попыток. Подождите минуту и попробуйте ещё раз.")
	return false
}

func (a *app) register(w http.ResponseWriter, r *http.Request, previousKey string, secure bool, now time.Time) {
	var input struct {
		credentials
		Name string `json:"name"`
	}
	if !decodeJSON(w, r, &input) {
		return
	}
	person := user{Name: strings.TrimSpace(input.Name), Email: normalizeEmail(input.Email)}
	if !validText(person.Name, 2, 100, false) {
		writeError(w, http.StatusBadRequest, "Укажите имя длиной от 2 до 100 символов.")
		return
	}
	if !validEmail(person.Email) {
		writeError(w, http.StatusBadRequest, "Введите корректный адрес электронной почты.")
		return
	}
	if length := utf8.RuneCountInString(input.Password); length < 12 || length > 128 || len(input.Password) > 512 {
		writeError(w, http.StatusBadRequest, "Пароль должен содержать от 12 до 128 символов.")
		return
	}
	if !a.allowAuth(w, person.Email, now) {
		return
	}
	defer a.auth.release()
	password, err := hashPassword(input.Password)
	if err != nil {
		serverError(w, err)
		return
	}
	token, err := randomHex(32)
	if err != nil {
		serverError(w, err)
		return
	}
	err = a.store.createAccount(account{user: person, Password: password}, sessionKey(token), previousKey, now)
	if errors.Is(err, errEmailUsed) {
		writeError(w, http.StatusConflict, "Аккаунт с таким адресом уже существует. Войдите в личный кабинет.")
		return
	}
	if err != nil {
		serverError(w, err)
		return
	}
	writeSessionCookie(w, token, secure, now)
	log.Println("storefront event=registered")
	writeJSON(w, http.StatusCreated, userResponse{person})
}

func (a *app) login(w http.ResponseWriter, r *http.Request, previousKey string, secure bool, now time.Time) {
	var input credentials
	if !decodeJSON(w, r, &input) {
		return
	}
	email := normalizeEmail(input.Email)
	if !validEmail(email) || len(input.Password) == 0 || len(input.Password) > 512 {
		writeError(w, http.StatusUnauthorized, "Неверный адрес электронной почты или пароль.")
		return
	}
	if !a.allowAuth(w, email, now) {
		return
	}
	defer a.auth.release()
	account, exists := a.store.registeredAccount(email)
	password := a.dummy
	if exists {
		password = account.Password
	}
	if !password.matches(input.Password) || !exists {
		writeError(w, http.StatusUnauthorized, "Неверный адрес электронной почты или пароль.")
		return
	}
	token, err := randomHex(32)
	if err != nil {
		serverError(w, err)
		return
	}
	if err := a.store.createSession(email, sessionKey(token), previousKey, now); err != nil {
		serverError(w, err)
		return
	}
	writeSessionCookie(w, token, secure, now)
	log.Println("storefront event=login")
	writeJSON(w, http.StatusOK, userResponse{account.user})
}

func (a *app) submitOrder(w http.ResponseWriter, r *http.Request, key string, now time.Time) {
	if _, authenticated := a.store.personForSession(key, now); !authenticated {
		writeError(w, http.StatusUnauthorized, "Войдите в личный кабинет, чтобы оформить заказ.")
		return
	}
	var request orderRequest
	if !decodeJSON(w, r, &request) {
		return
	}
	if message := request.normalize(); message != "" {
		writeError(w, http.StatusBadRequest, message)
		return
	}
	saved, created, err := a.store.submitOrder(key, request, request.fingerprint(), a.catalog, now)
	switch {
	case errors.Is(err, errUnauthenticated):
		writeError(w, http.StatusUnauthorized, "Войдите в личный кабинет, чтобы оформить заказ.")
	case errors.Is(err, errRequestReused):
		writeError(w, http.StatusConflict, "Содержимое заказа изменилось. Проверьте данные и оформите новый заказ.")
	case errors.Is(err, errUnavailable):
		writeError(w, http.StatusConflict, "Некоторые товары недоступны. Проверьте корзину.")
	case err != nil:
		serverError(w, err)
	default:
		status := http.StatusOK
		if created {
			log.Println("storefront event=order_submitted")
			status = http.StatusCreated
		}
		writeJSON(w, status, struct {
			Order order `json:"order"`
		}{saved})
	}
}
