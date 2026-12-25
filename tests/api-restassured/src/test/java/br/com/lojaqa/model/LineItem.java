package br.com.lojaqa.model;

public record LineItem(String productId, String name, int unitPriceCents, int quantity, int totalCents) {
}
