package main

import (
	"encoding/json"
	"errors"
	"os"
	"regexp"
)

const (
	maxLineItems = 100
	maxQuantity  = 10
	maxPrice     = (1<<53 - 1) / (maxLineItems * maxQuantity)
)

var productPage = regexp.MustCompile(`^product(?:-[1-9][0-9]*)?\.html$`)

type product struct {
	ID       string `json:"id"`
	Page     string `json:"page"`
	Name     string `json:"name"`
	Price    int64  `json:"price"`
	OldPrice int64  `json:"oldPrice"`
	InStock  bool   `json:"inStock"`
}

func loadCatalog(path string) (map[string]product, error) {
	data, err := os.ReadFile(path)
	if err != nil {
		return nil, err
	}
	var products []product
	if err := json.Unmarshal(data, &products); err != nil {
		return nil, err
	}
	if len(products) == 0 {
		return nil, errors.New("catalog has no products")
	}
	catalog := make(map[string]product, len(products))
	for _, item := range products {
		_, duplicate := catalog[item.ID]
		if item.ID == "" || duplicate || item.Name == "" || item.Price <= 0 || item.Price > maxPrice || item.OldPrice < 0 || item.OldPrice > maxPrice || !productPage.MatchString(item.Page) {
			return nil, errors.New("catalog contains an invalid product")
		}
		catalog[item.ID] = item
	}
	return catalog, nil
}
