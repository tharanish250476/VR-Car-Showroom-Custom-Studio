package com.showroom.model;

/** Anything that carries a price in whole rupees. */
public interface Priceable {
    long getPrice();

    /** Formats a rupee amount with Indian digit grouping, e.g. 6490000 becomes ₹64,90,000. */
    static String formatInr(long amount) {
        String digits = Long.toString(Math.abs(amount));
        StringBuilder out = new StringBuilder();
        int len = digits.length();
        if (len <= 3) {
            out.append(digits);
        } else {
            String last3 = digits.substring(len - 3);
            String rest = digits.substring(0, len - 3);
            StringBuilder grouped = new StringBuilder();
            for (int i = 0; i < rest.length(); i++) {
                if (i > 0 && (rest.length() - i) % 2 == 0) {
                    grouped.append(',');
                }
                grouped.append(rest.charAt(i));
            }
            out.append(grouped).append(',').append(last3);
        }
        return (amount < 0 ? "-" : "") + "\u20B9" + out;
    }
}
