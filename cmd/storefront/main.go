package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net"
	"net/http"
	"os"
	"os/signal"
	"path/filepath"
	"strings"
	"syscall"
	"time"
)

const (
	defaultAddress = "127.0.0.1:8080"
	defaultDataDir = ".storefront-data"
)

func main() {
	if err := run(os.Args[1:], os.Stdout); err != nil {
		log.Fatal(err)
	}
}

func run(args []string, output io.Writer) error {
	dir := os.Getenv("STORE_DATA_DIR")
	if dir == "" {
		dir = defaultDataDir
	}
	if len(args) > 0 {
		if len(args) == 1 && args[0] == "orders" {
			return printPendingOrders(dir, output)
		}
		return errors.New("usage: storefront [orders]")
	}
	address := os.Getenv("STORE_ADDR")
	if address == "" {
		address = defaultAddress
	}
	origin, err := configuredOrigin(address, os.Getenv("STORE_PUBLIC_ORIGIN"))
	if err != nil {
		return err
	}
	root, err := os.Getwd()
	if err != nil {
		return err
	}
	catalog, err := loadCatalog(filepath.Join(root, "data", "catalog.json"))
	if err != nil {
		return fmt.Errorf("load built catalog (run npm run build from the project root): %w", err)
	}
	files, err := newStaticFiles(root, catalog)
	if err != nil {
		return fmt.Errorf("load static files: %w", err)
	}
	database, err := openStore(dir)
	if err != nil {
		return fmt.Errorf("open storefront data: %w", err)
	}
	defer database.lock.Close()
	handler, err := newApp(database, catalog, files, origin)
	if err != nil {
		return err
	}
	server := &http.Server{
		Addr: address, Handler: handler, ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout: 15 * time.Second, WriteTimeout: 30 * time.Second, IdleTimeout: 60 * time.Second,
	}
	listener, err := net.Listen("tcp", address)
	if err != nil {
		return err
	}
	stop, cancel := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer cancel()
	done := make(chan error, 1)
	go func() {
		done <- server.Serve(listener)
	}()
	log.Printf("storefront listening on %s", listener.Addr())
	select {
	case err := <-done:
		return err
	case <-stop.Done():
		deadline, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()
		return server.Shutdown(deadline)
	}
}

func configuredOrigin(addr, public string) (string, error) {
	host, _, err := net.SplitHostPort(addr)
	if err != nil {
		return "", fmt.Errorf("invalid STORE_ADDR: %w", err)
	}
	if public != "" {
		origin := normalizeOrigin(public)
		if !strings.HasPrefix(origin, "https://") {
			return "", errors.New("STORE_PUBLIC_ORIGIN must be an HTTPS origin with no path, for example https://shop.example.com")
		}
		return origin, nil
	}
	if host != "localhost" && !net.ParseIP(host).IsLoopback() {
		return "", errors.New("a non-loopback STORE_ADDR requires STORE_PUBLIC_ORIGIN and an HTTPS reverse proxy")
	}
	return "", nil
}

func printPendingOrders(dir string, output io.Writer) error {
	loaded, err := loadState(dir)
	if err != nil {
		return err
	}
	type pendingOrder struct {
		order
		Email   string `json:"email"`
		Name    string `json:"name"`
		Phone   string `json:"phone"`
		Address string `json:"address"`
		Comment string `json:"comment,omitempty"`
	}
	pending := make([]pendingOrder, 0)
	for _, saved := range loaded.Orders {
		if saved.Order.Status == orderSubmitted {
			pending = append(pending, pendingOrder{
				order: saved.Order, Email: saved.Email, Name: saved.Name,
				Phone: saved.Phone, Address: saved.Address, Comment: saved.Comment,
			})
		}
	}
	encoder := json.NewEncoder(output)
	encoder.SetIndent("", "  ")
	return encoder.Encode(pending)
}
