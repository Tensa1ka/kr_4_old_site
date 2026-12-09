package main

import (
	"encoding/json"
	"errors"
	"fmt"
	"maps"
	"os"
	"path/filepath"
	"slices"
	"sync"
	"time"

	"github.com/gofrs/flock"
)

const storeVersion = 1

var (
	errEmailUsed       = errors.New("email already registered")
	errUnauthenticated = errors.New("missing or expired session")
	errRequestReused   = errors.New("idempotency key reused with different order details")
	errUnavailable     = errors.New("product unavailable")
)

type user struct {
	Name  string `json:"name"`
	Email string `json:"email"`
}

type account struct {
	user
	Password passwordDigest `json:"password"`
}

type session struct {
	Email     string    `json:"email"`
	ExpiresAt time.Time `json:"expiresAt"`
}

type storedOrder struct {
	Order       order  `json:"order"`
	Email       string `json:"email"`
	Name        string `json:"name"`
	Phone       string `json:"phone"`
	Address     string `json:"address"`
	Comment     string `json:"comment,omitempty"`
	RequestID   string `json:"requestId"`
	RequestHash string `json:"requestHash"`
}

type state struct {
	Version  int                `json:"version"`
	Accounts map[string]account `json:"accounts"`
	Sessions map[string]session `json:"sessions"`
	Orders   []storedOrder      `json:"orders"`
}

type store struct {
	mutex sync.RWMutex
	state state
	dir   string
	lock  *flock.Flock
}

func openStore(dir string) (*store, error) {
	if err := os.MkdirAll(dir, 0700); err != nil {
		return nil, err
	}
	if err := checkPrivateDirectory(dir); err != nil {
		return nil, err
	}
	lock := flock.New(filepath.Join(dir, "store.lock"), flock.SetPermissions(0600))
	locked, err := lock.TryLock()
	if err != nil {
		return nil, err
	}
	if !locked {
		return nil, errors.New("storefront data directory is already in use")
	}
	s := &store{dir: dir, lock: lock}
	loaded, err := loadState(dir)
	if errors.Is(err, os.ErrNotExist) {
		loaded = state{
			Version:  storeVersion,
			Accounts: make(map[string]account),
			Sessions: make(map[string]session),
			Orders:   make([]storedOrder, 0),
		}
		err = s.commit(loaded)
	}
	if err != nil {
		_ = lock.Close()
		return nil, err
	}
	s.state = loaded
	return s, nil
}

func checkPrivateDirectory(dir string) error {
	info, err := os.Lstat(dir)
	if err != nil {
		return err
	}
	if !info.IsDir() || info.Mode().Perm()&0077 != 0 {
		return fmt.Errorf("storefront data directory must be a private directory (mode 0700): %s", dir)
	}
	return nil
}

func loadState(dir string) (state, error) {
	var loaded state
	if err := checkPrivateDirectory(dir); err != nil {
		return loaded, err
	}
	path := filepath.Join(dir, "store.json")
	info, err := os.Lstat(path)
	if err != nil {
		return loaded, err
	}
	if !info.Mode().IsRegular() || info.Mode().Perm()&0077 != 0 {
		return loaded, errors.New("storefront data file must be a private regular file (mode 0600)")
	}
	data, err := os.ReadFile(path)
	if err != nil {
		return loaded, err
	}
	if err := json.Unmarshal(data, &loaded); err != nil {
		return state{}, errors.New("could not read the storefront data file")
	}
	if loaded.Version != storeVersion || loaded.Accounts == nil || loaded.Sessions == nil || loaded.Orders == nil {
		return state{}, errors.New("unsupported storefront data file format")
	}
	return loaded, nil
}

// commit replaces the snapshot while holding the store mutex. Previously visible
// records stay intact if an operation fails before the rename.
func (s *store) commit(next state) error {
	dir, err := os.Open(s.dir)
	if err != nil {
		return err
	}
	defer dir.Close()
	file, err := os.CreateTemp(s.dir, ".store-*")
	if err != nil {
		return err
	}
	defer os.Remove(file.Name())
	defer file.Close()
	if err := json.NewEncoder(file).Encode(next); err != nil {
		return err
	}
	if err := file.Sync(); err != nil {
		return err
	}
	if err := file.Close(); err != nil {
		return err
	}
	if err := os.Rename(file.Name(), filepath.Join(s.dir, "store.json")); err != nil {
		return err
	}
	s.state = next
	return dir.Sync()
}

func (s *store) registeredAccount(email string) (account, bool) {
	s.mutex.RLock()
	defer s.mutex.RUnlock()
	person, exists := s.state.Accounts[email]
	return person, exists
}

func (s *store) createAccount(person account, key, previousKey string, now time.Time) error {
	s.mutex.Lock()
	defer s.mutex.Unlock()
	if _, exists := s.state.Accounts[person.Email]; exists {
		return errEmailUsed
	}
	next := s.withSession(person.Email, key, previousKey, now)
	next.Accounts = maps.Clone(s.state.Accounts)
	next.Accounts[person.Email] = person
	return s.commit(next)
}

func (s *store) createSession(email, key, previousKey string, now time.Time) error {
	s.mutex.Lock()
	defer s.mutex.Unlock()
	return s.commit(s.withSession(email, key, previousKey, now))
}

func (s *store) withSession(email, key, previousKey string, now time.Time) state {
	next := s.state
	next.Sessions = make(map[string]session, len(s.state.Sessions)+1)
	for existingKey, existing := range s.state.Sessions {
		if existingKey != previousKey && now.Before(existing.ExpiresAt) {
			next.Sessions[existingKey] = existing
		}
	}
	next.Sessions[key] = session{Email: email, ExpiresAt: now.Add(sessionLife)}
	return next
}

func (s *store) personForSession(key string, now time.Time) (user, bool) {
	s.mutex.RLock()
	defer s.mutex.RUnlock()
	return s.state.personForSession(key, now)
}

func (s state) personForSession(key string, now time.Time) (user, bool) {
	session, exists := s.Sessions[key]
	if !exists || !now.Before(session.ExpiresAt) {
		return user{}, false
	}
	person, exists := s.Accounts[session.Email]
	return person.user, exists
}

func (s *store) endSession(key string) error {
	s.mutex.Lock()
	defer s.mutex.Unlock()
	if _, exists := s.state.Sessions[key]; !exists {
		return nil
	}
	next := s.state
	next.Sessions = maps.Clone(s.state.Sessions)
	delete(next.Sessions, key)
	return s.commit(next)
}

func (s *store) listOrders(key string, now time.Time) ([]order, error) {
	s.mutex.RLock()
	defer s.mutex.RUnlock()
	person, ok := s.state.personForSession(key, now)
	if !ok {
		return nil, errUnauthenticated
	}
	result := make([]order, 0)
	for index := len(s.state.Orders) - 1; index >= 0; index-- {
		saved := s.state.Orders[index]
		if saved.Email == person.Email {
			result = append(result, saved.Order)
		}
	}
	return result, nil
}

func (s *store) submitOrder(key string, request orderRequest, fingerprint string, catalog map[string]product, now time.Time) (order, bool, error) {
	s.mutex.Lock()
	defer s.mutex.Unlock()
	person, ok := s.state.personForSession(key, now)
	if !ok {
		return order{}, false, errUnauthenticated
	}
	for _, saved := range s.state.Orders {
		if saved.Email == person.Email && saved.RequestID == request.RequestID {
			if saved.RequestHash != fingerprint {
				return order{}, false, errRequestReused
			}
			return saved.Order, false, nil
		}
	}
	id, err := randomHex(16)
	if err != nil {
		return order{}, false, err
	}
	newOrder := order{ID: "CL-" + id, Status: orderSubmitted, CreatedAt: now}
	for _, item := range request.Items {
		product, exists := catalog[item.ID]
		if !exists || !product.InStock {
			return order{}, false, errUnavailable
		}
		newOrder.Items = append(newOrder.Items, orderItem{
			ID: item.ID, Name: product.Name, Quantity: item.Quantity, Price: product.Price,
		})
		newOrder.Total += product.Price * int64(item.Quantity)
	}
	next := s.state
	next.Orders = append(slices.Clone(s.state.Orders), storedOrder{
		Order: newOrder, Email: person.Email, Name: request.Name, Phone: request.Phone,
		Address: request.Address, Comment: request.Comment, RequestID: request.RequestID, RequestHash: fingerprint,
	})
	if err := s.commit(next); err != nil {
		return order{}, false, err
	}
	return newOrder, true, nil
}
