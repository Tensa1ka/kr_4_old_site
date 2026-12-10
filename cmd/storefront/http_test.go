package main

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

const (
	testOrigin   = "https://shop.example.com"
	testPassword = "пароль для магазина"
)

func testApp(t *testing.T, dir string) (*app, *store) {
	t.Helper()
	database, err := openStore(dir)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = database.lock.Close() })
	catalog := map[string]product{
		"product-1": {ID: "product-1", Page: "product.html", Name: "Наушники", Price: 5990, InStock: true},
		"product-2": {ID: "product-2", Page: "product-2.html", Name: "Колонка", Price: 3490},
	}
	handler, err := newApp(database, catalog, http.NotFoundHandler(), testOrigin)
	if err != nil {
		t.Fatal(err)
	}
	return handler, database
}

func api(h http.Handler, method, path, origin string, payload any, cookie *http.Cookie) *httptest.ResponseRecorder {
	var body bytes.Buffer
	if payload != nil {
		_ = json.NewEncoder(&body).Encode(payload)
	}
	request := httptest.NewRequest(method, testOrigin+path, &body)
	if method == http.MethodPost {
		request.Header.Set("Content-Type", "application/json")
		if origin != "" {
			request.Header.Set("Origin", origin)
		}
	}
	if cookie != nil {
		request.AddCookie(cookie)
	}
	response := httptest.NewRecorder()
	h.ServeHTTP(response, request)
	return response
}

func expectStatus(t *testing.T, result *httptest.ResponseRecorder, want int) {
	t.Helper()
	if result.Code != want {
		t.Fatalf("status = %d, want %d; body %s", result.Code, want, result.Body.String())
	}
}

func decodeBody[T any](t *testing.T, response *httptest.ResponseRecorder) T {
	t.Helper()
	var payload T
	if err := json.Unmarshal(response.Body.Bytes(), &payload); err != nil {
		t.Fatal(err)
	}
	return payload
}

func registerUser(t *testing.T, handler http.Handler, email string) *http.Cookie {
	t.Helper()
	response := api(handler, http.MethodPost, "/api/register", testOrigin,
		map[string]string{"name": "Тестовый покупатель", "email": email, "password": testPassword}, nil)
	expectStatus(t, response, http.StatusCreated)
	cookies := response.Result().Cookies()
	if len(cookies) != 1 {
		t.Fatalf("register returned %d cookies, want 1", len(cookies))
	}
	return cookies[0]
}

func TestAuthenticationAndSessionLifecycle(t *testing.T) {
	dir := filepath.Join(t.TempDir(), "store")
	handler, database := testApp(t, dir)
	me := func(cookie *http.Cookie) *httptest.ResponseRecorder {
		return api(handler, http.MethodGet, "/api/me", "", nil, cookie)
	}
	expectStatus(t, me(nil), http.StatusUnauthorized)
	guestSession := api(handler, http.MethodGet, "/api/session", "", nil, nil)
	expectStatus(t, guestSession, http.StatusOK)
	if guestSession.Body.String() != "{\"user\":null}\n" {
		t.Fatalf("unexpected guest session response: %s", guestSession.Body.String())
	}
	cookie := registerUser(t, handler, "BUYER@EXAMPLE.COM")
	if cookie.Name != "__Host-circuit_lane_session" || !cookie.HttpOnly || !cookie.Secure || cookie.SameSite != http.SameSiteStrictMode || cookie.Path != "/" {
		t.Fatalf("missing cookie security attributes: %+v", cookie)
	}
	response := me(cookie)
	expectStatus(t, response, http.StatusOK)
	if result := decodeBody[userResponse](t, response); result.User.Email != "buyer@example.com" {
		t.Fatalf("wrong account: %+v", result)
	}
	activeSession := api(handler, http.MethodGet, "/api/session", "", nil, cookie)
	expectStatus(t, activeSession, http.StatusOK)
	if activeSession.Body.String() != response.Body.String() {
		t.Fatalf("session returned a different account: %s", activeSession.Body.String())
	}
	if response.Header().Get("Cache-Control") != "no-store" {
		t.Fatal("account response must disable caching")
	}
	duplicate := api(handler, http.MethodPost, "/api/register", testOrigin,
		map[string]string{"name": "Покупатель", "email": "buyer@example.com", "password": testPassword}, nil)
	expectStatus(t, duplicate, http.StatusConflict)
	login := func(email, password string, old *http.Cookie) *httptest.ResponseRecorder {
		return api(handler, http.MethodPost, "/api/login", testOrigin, credentials{Email: email, Password: password}, old)
	}
	known := login("buyer@example.com", "wrong-password", nil)
	unknown := login("someone@example.com", "wrong-password", nil)
	expectStatus(t, known, http.StatusUnauthorized)
	expectStatus(t, unknown, http.StatusUnauthorized)
	if known.Body.String() != unknown.Body.String() {
		t.Fatal("login errors disclose whether account exists")
	}
	signedIn := login("Buyer@example.com", testPassword, cookie)
	expectStatus(t, signedIn, http.StatusOK)
	newCookie := signedIn.Result().Cookies()[0]
	if newCookie.Value == cookie.Value {
		t.Fatal("login must rotate the session token")
	}
	expectStatus(t, me(cookie), http.StatusUnauthorized)
	expectStatus(t, me(newCookie), http.StatusOK)
	persisted, err := os.ReadFile(filepath.Join(dir, "store.json"))
	if err != nil {
		t.Fatal(err)
	}
	if bytes.Contains(persisted, []byte(testPassword)) || bytes.Contains(persisted, []byte(newCookie.Value)) {
		t.Fatal("plaintext credential persisted")
	}
	if err := checkPrivateStateFile(filepath.Join(dir, "store.json")); err != nil {
		t.Fatalf("unexpected data file permissions: %v", err)
	}
	if concurrent, err := openStore(dir); err == nil {
		_ = concurrent.lock.Close()
		t.Fatal("second writer opened the same data directory")
	}
	logout := api(handler, http.MethodPost, "/api/logout", testOrigin, nil, newCookie)
	expectStatus(t, logout, http.StatusNoContent)
	if cleared := logout.Result().Cookies()[0]; cleared.MaxAge != -1 {
		t.Fatal("logout did not clear the session cookie")
	}
	expectStatus(t, me(newCookie), http.StatusUnauthorized)
	signedIn = login("buyer@example.com", testPassword, nil)
	expectStatus(t, signedIn, http.StatusOK)
	expiring := signedIn.Result().Cookies()[0]
	key := sessionKey(expiring.Value)
	database.mutex.Lock()
	saved := database.state.Sessions[key]
	saved.ExpiresAt = time.Now().Add(-time.Minute)
	database.state.Sessions[key] = saved
	database.mutex.Unlock()
	expectStatus(t, me(expiring), http.StatusUnauthorized)
}

func TestOriginChecks(t *testing.T) {
	handler, _ := testApp(t, filepath.Join(t.TempDir(), "store"))
	for _, origin := range []string{"", "null", "https://other.example.com", "http://shop.example.com", "https://shop.example.com:8443"} {
		t.Run(origin, func(t *testing.T) {
			expectStatus(t, api(handler, http.MethodPost, "/api/logout", origin, nil, nil), http.StatusForbidden)
		})
	}
	request := httptest.NewRequest(http.MethodGet, "http://other.example.com/api/status", nil)
	request.Header.Set("X-Forwarded-Host", "shop.example.com")
	request.Header.Set("X-Forwarded-Proto", "https")
	response := httptest.NewRecorder()
	handler.ServeHTTP(response, request)
	expectStatus(t, response, http.StatusForbidden)
	expectStatus(t, api(handler, http.MethodGet, "/api/status", "", nil, nil), http.StatusOK)
}

func TestOrdersAreAuthoritativeIdempotentAndAccountScoped(t *testing.T) {
	dir := filepath.Join(t.TempDir(), "store")
	handler, database := testApp(t, dir)
	req := orderRequest{
		Name: "Анна Покупатель", Phone: "8 (900) 111-22-33", Address: "Москва, Тестовая улица, 10",
		Comment: "Оставить у двери\nПозвонить заранее", RequestID: "a2640e45-a610-4484-913e-3a453a8d31d6",
		Items: []requestedItem{{ID: "product-1", Quantity: 2}},
	}
	post := func(h http.Handler, payload any, cookie *http.Cookie) *httptest.ResponseRecorder {
		return api(h, http.MethodPost, "/api/orders", testOrigin, payload, cookie)
	}
	get := func(h http.Handler, cookie *http.Cookie) *httptest.ResponseRecorder {
		return api(h, http.MethodGet, "/api/orders", "", nil, cookie)
	}
	expectStatus(t, get(handler, nil), http.StatusUnauthorized)
	expectStatus(t, post(handler, req, nil), http.StatusUnauthorized)
	alice := registerUser(t, handler, "alice@example.com")
	bob := registerUser(t, handler, "bob@example.com")
	withPrice := map[string]any{"name": req.Name, "phone": req.Phone, "address": req.Address, "requestId": req.RequestID,
		"items": []map[string]any{{"id": "product-1", "quantity": 2, "price": 1}}}
	expectStatus(t, post(handler, withPrice, alice), http.StatusBadRequest)
	unavailable := req
	unavailable.Items = []requestedItem{{ID: "product-2", Quantity: 1}}
	expectStatus(t, post(handler, unavailable, alice), http.StatusConflict)
	responses := make(chan *httptest.ResponseRecorder, 2)
	for range 2 {
		go func() { responses <- post(handler, req, alice) }()
	}
	first, second := <-responses, <-responses
	if first.Code == http.StatusOK {
		first, second = second, first
	}
	expectStatus(t, first, http.StatusCreated)
	expectStatus(t, second, http.StatusOK)
	type orderResponse struct{ Order order }
	original := decodeBody[orderResponse](t, first).Order
	if original.Total != 11980 || original.Status != orderSubmitted || len(original.Items) != 1 || original.Items[0].Price != 5990 || original.ID == "" {
		t.Fatalf("unexpected order: %+v", original)
	}
	if replayed := decodeBody[orderResponse](t, second).Order; replayed.ID != original.ID {
		t.Fatal("request replay created another order")
	}
	changed := req
	changed.Address += ", квартира 5"
	expectStatus(t, post(handler, changed, alice), http.StatusConflict)
	bobOrders := get(handler, bob)
	expectStatus(t, bobOrders, http.StatusOK)
	if bobOrders.Body.String() != "{\"orders\":[]}\n" {
		t.Fatal("account could see another buyer's order")
	}
	bobSubmission := post(handler, req, bob)
	expectStatus(t, bobSubmission, http.StatusCreated)
	if decodeBody[orderResponse](t, bobSubmission).Order.ID == original.ID {
		t.Fatal("idempotency shared across accounts")
	}
	if err := database.lock.Close(); err != nil {
		t.Fatal(err)
	}
	restarted, _ := testApp(t, dir)
	delete(restarted.catalog, "product-1")
	aliceOrders := get(restarted, alice)
	expectStatus(t, aliceOrders, http.StatusOK)
	type orderList struct{ Orders []order }
	listed := decodeBody[orderList](t, aliceOrders).Orders
	if len(listed) != 1 || listed[0].ID != original.ID {
		t.Fatalf("order missing on restart: %+v", listed)
	}
	for _, private := range []string{req.Name, req.Phone, req.Address, "email", "comment", "phone", "address"} {
		if strings.Contains(aliceOrders.Body.String(), private) {
			t.Fatalf("order history included fulfillment field: %q", private)
		}
	}
	replay := post(restarted, req, alice)
	expectStatus(t, replay, http.StatusOK)
	if decodeBody[orderResponse](t, replay).Order.ID != original.ID {
		t.Fatal("idempotency did not survive restart and catalog updates")
	}
	var output bytes.Buffer
	if err := printPendingOrders(dir, &output); err != nil {
		t.Fatal(err)
	}
	var exported []struct{ ID, Email, Name, Phone, Address, Comment string }
	if err := json.Unmarshal(output.Bytes(), &exported); err != nil || len(exported) != 2 {
		t.Fatalf("unexpected operator output: %s (%v)", &output, err)
	}
	if listed := exported[0]; listed.ID != original.ID || listed.Email != "alice@example.com" || listed.Name != req.Name || listed.Phone != "+79001112233" || listed.Address != req.Address || listed.Comment != req.Comment {
		t.Fatal("operator output omitted fulfillment details")
	}
	if bytes.Contains(output.Bytes(), []byte(req.Comment)) {
		t.Fatal("operator output contains an unescaped user-supplied line break")
	}
}
