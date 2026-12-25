package br.com.lojaqa.model;

import java.util.List;

public record Cart(List<LineItem> items, String coupon, int subtotalCents, int discountCents,
                   int shippingCents, int totalCents) {
}
