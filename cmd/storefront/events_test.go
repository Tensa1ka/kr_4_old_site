package main

import (
	"net/http"
	"testing"
)

func TestStorefrontEventsAcceptOnlyKnownCodes(t *testing.T) {
	server, _ := testApp(t, t.TempDir())
	post := func(origin string, payload map[string]string) int {
		return api(server, http.MethodPost, "/api/events", origin, payload, nil).Code
	}
	payload := map[string]string{"event": "cart_added"}
	if status := post(testOrigin, payload); status != http.StatusNoContent {
		t.Fatalf("valid event status = %d", status)
	}
	if status := post("https://example.org", payload); status != http.StatusForbidden {
		t.Fatalf("cross-origin status = %d", status)
	}
	if status := post(testOrigin, map[string]string{"event": "free text"}); status != http.StatusBadRequest {
		t.Fatalf("unknown event status = %d", status)
	}
	if status := post(testOrigin, map[string]string{"event": "cart_added", "email": "test@example.com"}); status != http.StatusBadRequest {
		t.Fatalf("unexpected field status = %d", status)
	}
}
