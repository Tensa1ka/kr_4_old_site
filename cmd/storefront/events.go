package main

import (
	"log"
	"net/http"
	"sync"
	"time"
)

type eventWindow struct {
	mu    sync.Mutex
	start time.Time
	count int
}

func (a *app) recordEvent(w http.ResponseWriter, r *http.Request, now time.Time) {
	var payload struct {
		Event string `json:"event"`
	}
	r.Body = http.MaxBytesReader(w, r.Body, 160)
	if !decodeJSON(w, r, &payload) {
		return
	}
	switch payload.Event {
	case "cart_added", "cart_removed", "cart_quantity_changed", "cart_batch_added", "cart_limit",
		"cart_storage_failed", "cart_link_copied", "cart_link_shown",
		"favorites_added", "favorites_removed", "comparison_added", "comparison_removed", "comparison_limit",
		"theme_light", "theme_dark":
	default:
		writeError(w, http.StatusBadRequest, "Неизвестное событие.")
		return
	}

	a.events.mu.Lock()
	if now.Sub(a.events.start) >= time.Minute {
		a.events.start = now
		a.events.count = 0
	}
	if a.events.count >= 300 {
		a.events.mu.Unlock()
		writeError(w, http.StatusTooManyRequests, "Слишком много событий.")
		return
	}
	a.events.count++
	a.events.mu.Unlock()
	log.Printf("storefront event=%s", payload.Event)
	w.WriteHeader(http.StatusNoContent)
}
