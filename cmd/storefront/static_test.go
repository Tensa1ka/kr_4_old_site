package main

import (
	"crypto/sha256"
	"encoding/base64"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestStaticAllowlistAndContentSecurityPolicy(t *testing.T) {
	root := t.TempDir()
	for _, directory := range []string{"images/pexels", "images/unsplash", "data", ".storefront-data", "js"} {
		if err := os.MkdirAll(filepath.Join(root, directory), 0700); err != nil {
			t.Fatal(err)
		}
	}
	const script = `console.log("bootstrap")`
	for path, content := range map[string]string{
		"index.html": "<script>" + script + "</script>", "contacts.html": "<h1>Contacts</h1>",
		"about.html": "<h1>О нас</h1>", "images/pexels/headphones.avif": "image fixture", "data/catalog.json": "catalog fixture",
		".storefront-data/store.json": "private database fixture", "js/unused.js": "unused script",
	} {
		if err := os.WriteFile(filepath.Join(root, path), []byte(content), 0600); err != nil {
			t.Fatal(err)
		}
	}
	if err := os.Symlink(filepath.Join(root, ".storefront-data/store.json"), filepath.Join(root, "favicon.ico")); err != nil {
		t.Fatal(err)
	}
	files, err := newStaticFiles(root, nil)
	if err != nil {
		t.Fatal(err)
	}
	get := func(path string) *httptest.ResponseRecorder {
		request := httptest.NewRequest(http.MethodGet, "http://localhost"+path, nil)
		response := httptest.NewRecorder()
		files.ServeHTTP(response, request)
		return response
	}
	for _, path := range []string{"/data/catalog.json", "/.storefront-data/store.json", "/images/pexels/../../data/catalog.json", "/favicon.ico", "/js/unused.js", "/images/"} {
		t.Run(path, func(t *testing.T) { expectStatus(t, get(path), http.StatusNotFound) })
	}
	for _, path := range []string{"/", "/index.html", "/contacts.html", "/about.html", "/images/pexels/headphones.avif"} {
		t.Run(path, func(t *testing.T) { expectStatus(t, get(path), http.StatusOK) })
	}
	digest := sha256.Sum256([]byte(script))
	hash := "'sha256-" + base64.StdEncoding.EncodeToString(digest[:]) + "'"
	indexCSP := get("/").Header().Get("Content-Security-Policy")
	if !strings.Contains(indexCSP, "script-src 'self' "+hash) || strings.Contains(indexCSP, "https://yandex.ru") {
		t.Fatalf("unexpected CSP for homepage: %q", indexCSP)
	}
	if csp := get("/contacts.html").Header().Get("Content-Security-Policy"); !strings.Contains(csp, "frame-src https://yandex.ru") || !strings.Contains(csp, "frame-ancestors 'none'") {
		t.Fatalf("unexpected CSP for contacts page: %q", csp)
	}
}
