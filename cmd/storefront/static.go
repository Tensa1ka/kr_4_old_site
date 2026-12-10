package main

import (
	"bytes"
	"crypto/sha256"
	"encoding/base64"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strings"
)

var inlineScript = regexp.MustCompile(`(?s)<script>(.*?)</script>`)

type staticFiles struct {
	root  string
	paths map[string]string
}

func newStaticFiles(root string, catalog map[string]product) (*staticFiles, error) {
	root, err := filepath.EvalSymlinks(root)
	if err != nil {
		return nil, err
	}
	files := &staticFiles{root: root, paths: map[string]string{"/": "index.html"}}
	for _, filename := range []string{
		"index.html", "catalog.html", "contacts.html", "about.html", "cart.html", "order.html", "account.html",
		"compare.html", "favorites.html", "favicon.ico", "js/storefront.js", "css/style.css",
		"fonts/manrope-cyrillic-wght-normal.woff2", "fonts/manrope-latin-wght-normal.woff2",
		"images/preview.jpg",
	} {
		files.paths["/"+filename] = filename
	}
	for _, item := range catalog {
		files.paths["/"+item.Page] = item.Page
	}
	for _, directory := range []string{"images/pexels", "images/unsplash"} {
		entries, err := os.ReadDir(filepath.Join(root, directory))
		if err != nil {
			return nil, err
		}
		for _, entry := range entries {
			switch filepath.Ext(entry.Name()) {
			case ".avif", ".webp", ".jpg":
				if entry.Type().IsRegular() {
					name := directory + "/" + entry.Name()
					files.paths["/"+name] = name
				}
			}
		}
	}
	return files, nil
}

func (f *staticFiles) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	name, allowed := f.paths[r.URL.Path]
	if !allowed {
		http.NotFound(w, r)
		return
	}
	if r.Method != http.MethodGet && r.Method != http.MethodHead {
		w.Header().Set("Allow", "GET, HEAD")
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}
	path := filepath.Join(f.root, filepath.FromSlash(name))
	resolved, err := filepath.EvalSymlinks(path)
	if err != nil || path != resolved {
		http.NotFound(w, r)
		return
	}
	file, err := os.Open(path)
	if err != nil {
		http.NotFound(w, r)
		return
	}
	defer file.Close()
	info, err := file.Stat()
	if err != nil || !info.Mode().IsRegular() {
		http.NotFound(w, r)
		return
	}
	var body io.ReadSeeker = file
	switch filepath.Ext(name) {
	case ".html":
		content, err := io.ReadAll(file)
		if err != nil {
			http.Error(w, "Page unavailable", http.StatusInternalServerError)
			return
		}
		body = bytes.NewReader(content)
		w.Header().Set("Content-Security-Policy", pageCSP(name, content))
		w.Header().Set("Cache-Control", "no-cache")
	case ".js", ".css":
		w.Header().Set("Cache-Control", "no-cache")
	default:
		w.Header().Set("Cache-Control", "public, max-age=86400")
	}
	http.ServeContent(w, r, name, info.ModTime(), body)
}

func pageCSP(name string, page []byte) string {
	var policy strings.Builder
	policy.WriteString("default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; style-src 'self' 'unsafe-inline'; script-src 'self'")
	for _, match := range inlineScript.FindAllSubmatch(page, -1) {
		hash := sha256.Sum256(match[1])
		policy.WriteString(" 'sha256-")
		policy.WriteString(base64.StdEncoding.EncodeToString(hash[:]))
		policy.WriteString("'")
	}
	if name == "contacts.html" {
		policy.WriteString("; frame-src https://yandex.ru")
	}
	return policy.String()
}
