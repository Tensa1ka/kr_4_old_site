package main

import (
	"encoding/json"
	"net/http"
	"reflect"
	"testing"
)

func TestQuoteUsesCatalogPricesAndDiscounts(t *testing.T) {
	handler, _ := testApp(t, t.TempDir())
	handler.catalog["discounted"] = product{ID: "discounted", Name: "Тестовые часы", Price: 7190, OldPrice: 8990, InStock: true}
	items := []requestedItem{{ID: "discounted", Quantity: 2}, {ID: "product-1", Quantity: 1}}
	payload := map[string]any{"items": items}
	response := api(handler, http.MethodPost, "/api/quote", testOrigin, payload, nil)
	expectStatus(t, response, http.StatusOK)
	result := decodeBody[priceQuote](t, response)
	if result.Total != 20370 || result.Savings != 3600 || result.Items[0].LineTotal != 14380 || result.Items[0].DiscountPercent != 20 {
		t.Fatalf("unexpected quote: %+v", result)
	}
	cookie := registerUser(t, handler, "buyer@example.com")
	request := orderRequest{Items: items, Name: "Тестовый покупатель", Phone: "+79001112233", Address: "Москва, Тестовая улица, 1", RequestID: "test-pricing-order"}
	submitted := api(handler, http.MethodPost, "/api/orders", testOrigin, request, cookie)
	expectStatus(t, submitted, http.StatusCreated)
	saved := decodeBody[struct{ Order order }](t, submitted).Order
	if !reflect.DeepEqual(saved.priceQuote, result) {
		t.Fatalf("saved order pricing = %+v, want %+v", saved.priceQuote, result)
	}

	invalid := map[string]any{"items": []map[string]any{{"id": "discounted", "quantity": 1, "price": 1}}}
	expectStatus(t, api(handler, http.MethodPost, "/api/quote", testOrigin, invalid, nil), http.StatusBadRequest)
	payload["items"] = []requestedItem{{ID: "product-2", Quantity: 1}}
	expectStatus(t, api(handler, http.MethodPost, "/api/quote", testOrigin, payload, nil), http.StatusConflict)
}

func TestHistoricalOrderKeepsSavedTotal(t *testing.T) {
	var stored order
	if err := json.Unmarshal([]byte(`{"id":"CL-old","total":1990,"items":[{"id":"product-1","quantity":1,"price":1990}]}`), &stored); err != nil {
		t.Fatal(err)
	}
	if stored.Total != 1990 || stored.Savings != 0 || len(stored.Items) != 1 || stored.Items[0].Price != 1990 {
		t.Fatalf("unexpected historical order: %+v", stored)
	}
}
