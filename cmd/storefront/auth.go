package main

import (
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"net/http"
	"net/mail"
	"strings"
	"sync"
	"time"
	"unicode"
	"unicode/utf8"

	"golang.org/x/crypto/argon2"
)

const sessionLife = 30 * 24 * time.Hour

type passwordDigest struct {
	Salt []byte `json:"salt"`
	Hash []byte `json:"hash"`
}

func hashPassword(password string) (passwordDigest, error) {
	salt := make([]byte, 16)
	if _, err := rand.Read(salt); err != nil {
		return passwordDigest{}, err
	}
	return passwordDigest{Salt: salt, Hash: passwordHash(password, salt)}, nil
}

func passwordHash(password string, salt []byte) []byte {
	return argon2.IDKey([]byte(password), salt, 2, 19*1024, 1, 32)
}

func (d passwordDigest) matches(password string) bool {
	return subtle.ConstantTimeCompare(passwordHash(password, d.Salt), d.Hash) == 1
}

func normalizeEmail(value string) string {
	return strings.ToLower(strings.TrimSpace(value))
}

func validEmail(value string) bool {
	if len(value) > 254 || !validText(value, 1, 254, false) {
		return false
	}
	address, err := mail.ParseAddress(value)
	return err == nil && address.Name == "" && address.Address == value
}

func validText(value string, min, max int, multiline bool) bool {
	length := utf8.RuneCountInString(value)
	if length < min || length > max {
		return false
	}
	return !strings.ContainsFunc(value, func(character rune) bool {
		if multiline && (character == '\n' || character == '\r' || character == '\t') {
			return false
		}
		return unicode.IsControl(character) || unicode.Is(unicode.Bidi_Control, character)
	})
}

func randomHex(length int) (string, error) {
	value := make([]byte, length)
	if _, err := rand.Read(value); err != nil {
		return "", err
	}
	return hex.EncodeToString(value), nil
}

func sessionKey(token string) string {
	if len(token) != 64 {
		return ""
	}
	digest := sha256.Sum256([]byte(token))
	return hex.EncodeToString(digest[:])
}

func cookieName(secure bool) string {
	if secure {
		return "__Host-circuit_lane_session"
	}
	return "circuit_lane_session"
}

func readSessionKey(r *http.Request, secure bool) string {
	cookie, err := r.Cookie(cookieName(secure))
	if err != nil {
		return ""
	}
	return sessionKey(cookie.Value)
}

func writeSessionCookie(w http.ResponseWriter, token string, secure bool, now time.Time) {
	cookie := &http.Cookie{
		Name: cookieName(secure), Value: token, Path: "/", Secure: secure,
		HttpOnly: true, SameSite: http.SameSiteStrictMode,
		Expires: now.Add(sessionLife), MaxAge: int(sessionLife.Seconds()),
	}
	if token == "" {
		cookie.Expires = time.Unix(0, 0).UTC()
		cookie.MaxAge = -1
	}
	http.SetCookie(w, cookie)
}

// Bound both guessing attempts and concurrent Argon2 work. The cap is shared by
// the server because an untrusted remote address may belong to a reverse proxy.
type authLimiter struct {
	mutex     sync.Mutex
	window    time.Time
	attempts  int
	byEmail   map[string]int
	available chan struct{}
}

func (l *authLimiter) acquire(email string, now time.Time) bool {
	select {
	case l.available <- struct{}{}:
	default:
		return false
	}
	l.mutex.Lock()
	defer l.mutex.Unlock()
	if !now.Before(l.window) {
		l.window = now.Add(time.Minute)
		l.attempts = 0
		l.byEmail = make(map[string]int)
	}
	if l.attempts >= 180 || l.byEmail[email] >= 10 {
		l.release()
		return false
	}
	l.attempts++
	l.byEmail[email]++
	return true
}

func (l *authLimiter) release() {
	<-l.available
}
