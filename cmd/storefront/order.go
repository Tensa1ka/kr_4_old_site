package main

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"regexp"
	"slices"
	"strings"
	"time"
)

const orderSubmitted = "submitted"

var (
	requestIDPattern = regexp.MustCompile(`^[A-Za-z0-9_-]{16,128}$`)
	phonePattern     = regexp.MustCompile(`^(?:\+?7|8)[0-9 ()-]+$`)
)

type requestedItem struct {
	ID       string `json:"id"`
	Quantity int    `json:"quantity"`
}

type orderRequest struct {
	Items     []requestedItem `json:"items"`
	Name      string          `json:"name"`
	Phone     string          `json:"phone"`
	Address   string          `json:"address"`
	Comment   string          `json:"comment"`
	RequestID string          `json:"requestId"`
}

type orderItem struct {
	ID              string `json:"id"`
	Name            string `json:"name"`
	Quantity        int    `json:"quantity"`
	Price           int64  `json:"price"`
	LineTotal       int64  `json:"lineTotal,omitempty"`
	DiscountPercent int64  `json:"discountPercent,omitempty"`
}

type priceQuote struct {
	Total   int64       `json:"total"`
	Savings int64       `json:"savings"`
	Items   []orderItem `json:"items"`
}

type order struct {
	ID        string    `json:"id"`
	Status    string    `json:"status"`
	CreatedAt time.Time `json:"createdAt"`
	priceQuote
}

func (r *orderRequest) normalize() string {
	r.Name = strings.TrimSpace(r.Name)
	r.Phone = strings.TrimSpace(r.Phone)
	r.Address = strings.TrimSpace(r.Address)
	r.Comment = strings.TrimSpace(r.Comment)
	if !validText(r.Name, 2, 100, false) {
		return "Укажите имя длиной от 2 до 100 символов."
	}
	phone := strings.Map(func(character rune) rune {
		if character >= '0' && character <= '9' {
			return character
		}
		return -1
	}, r.Phone)
	if len(r.Phone) > 30 || !phonePattern.MatchString(r.Phone) || len(phone) != 11 {
		return "Введите номер телефона из 11 цифр, начиная с +7 или 8."
	}
	r.Phone = "+7" + phone[1:]
	if !validText(r.Address, 5, 300, true) {
		return "Укажите адрес доставки длиной от 5 до 300 символов."
	}
	if !validText(r.Comment, 0, 1000, true) {
		return "Сократите комментарий до 1000 символов."
	}
	if !requestIDPattern.MatchString(r.RequestID) {
		return "Не удалось проверить номер запроса. Обновите страницу и повторите попытку."
	}
	return validateRequestedItems(r.Items)
}

func validateRequestedItems(items []requestedItem) string {
	if len(items) == 0 || len(items) > maxLineItems {
		return "Проверьте список товаров в корзине."
	}
	seen := make(map[string]bool, len(items))
	for _, item := range items {
		if item.ID == "" || len(item.ID) > 100 || seen[item.ID] || item.Quantity < 1 || item.Quantity > maxQuantity {
			return "Проверьте товары и их количество в корзине."
		}
		seen[item.ID] = true
	}
	return ""
}

func (r orderRequest) fingerprint() string {
	// Reordered lines represent the same request. Preserve the original display order.
	r.Items = slices.Clone(r.Items)
	slices.SortFunc(r.Items, func(a, b requestedItem) int { return strings.Compare(a.ID, b.ID) })
	data, _ := json.Marshal(r) // The request contains only strings, integers and slices.
	digest := sha256.Sum256(data)
	return hex.EncodeToString(digest[:])
}
