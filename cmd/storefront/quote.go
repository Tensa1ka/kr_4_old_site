package main

import (
	"net/http"

	"github.com/Tensa1ka/kr_4_old_site/internal/pricing"
)

func calculateOrderPrice(items []requestedItem, catalog map[string]product) (priceQuote, error) {
	quote := priceQuote{Items: make([]orderItem, 0, len(items))}
	for _, item := range items {
		product, exists := catalog[item.ID]
		if !exists || !product.InStock {
			return priceQuote{}, errUnavailable
		}
		discount := pricing.Between(product.Price, product.OldPrice)
		lineTotal := product.Price * int64(item.Quantity)
		quote.Items = append(quote.Items, orderItem{
			ID: product.ID, Name: product.Name, Quantity: item.Quantity, Price: product.Price,
			LineTotal: lineTotal, DiscountPercent: discount.Percent,
		})
		quote.Total += lineTotal
		quote.Savings += discount.Amount * int64(item.Quantity)
	}
	return quote, nil
}

func (a *app) quote(w http.ResponseWriter, r *http.Request) {
	var request struct {
		Items []requestedItem `json:"items"`
	}
	if !decodeJSON(w, r, &request) {
		return
	}
	if message := validateRequestedItems(request.Items); message != "" {
		writeError(w, http.StatusBadRequest, message)
		return
	}
	result, err := calculateOrderPrice(request.Items, a.catalog)
	if err != nil {
		writeError(w, http.StatusConflict, "Некоторые товары недоступны. Проверьте корзину.")
		return
	}
	writeJSON(w, http.StatusOK, result)
}
