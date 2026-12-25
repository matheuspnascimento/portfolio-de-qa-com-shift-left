package br.com.lojaqa.model;

import java.util.List;

public record Order(String id, String status, List<LineItem> items, String coupon, int subtotalCents,
                    int discountCents, int shippingCents, int totalCents, String createdAt) {
}
