package com.showroom.service;

import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Minimal single-page PDF writer: filled rectangles and Helvetica text only.
 * Written by hand so the project needs no PDF library. Text is limited to Latin-1.
 */
public final class SimplePdf {
    public static final double PAGE_WIDTH = 595;
    public static final double PAGE_HEIGHT = 842;

    private final StringBuilder content = new StringBuilder();

    public SimplePdf rect(double x, double y, double w, double h, double r, double g, double b) {
        content.append(String.format(Locale.ROOT, "%.3f %.3f %.3f rg %.2f %.2f %.2f %.2f re f\n",
                r, g, b, x, y, w, h));
        return this;
    }

    public SimplePdf text(double x, double y, boolean bold, double size,
                          double r, double g, double b, String s) {
        content.append(String.format(Locale.ROOT,
                "BT /%s %.1f Tf %.3f %.3f %.3f rg %.2f %.2f Td (%s) Tj ET\n",
                bold ? "F2" : "F1", size, r, g, b, x, y, escape(s)));
        return this;
    }

    static String escape(String s) {
        StringBuilder out = new StringBuilder();
        for (char c : s.toCharArray()) {
            if (c == '(' || c == ')' || c == '\\') {
                out.append('\\').append(c);
            } else if (c < 32 || c > 255) {
                out.append('?');
            } else {
                out.append(c);
            }
        }
        return out.toString();
    }

    public byte[] build() {
        String stream = content.toString();
        List<String> objects = new ArrayList<>();
        objects.add("<< /Type /Catalog /Pages 2 0 R >>");
        objects.add("<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
        objects.add(String.format(Locale.ROOT,
                "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 %.0f %.0f] /Contents 4 0 R "
                        + "/Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>", PAGE_WIDTH, PAGE_HEIGHT));
        objects.add("<< /Length " + stream.getBytes(StandardCharsets.ISO_8859_1).length
                + " >>\nstream\n" + stream + "endstream");
        objects.add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
        objects.add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");

        StringBuilder pdf = new StringBuilder("%PDF-1.4\n");
        int[] offsets = new int[objects.size()];
        for (int i = 0; i < objects.size(); i++) {
            offsets[i] = pdf.length();
            pdf.append(i + 1).append(" 0 obj\n").append(objects.get(i)).append("\nendobj\n");
        }
        int xref = pdf.length();
        pdf.append("xref\n0 ").append(objects.size() + 1).append("\n");
        pdf.append("0000000000 65535 f \n");
        for (int off : offsets) {
            pdf.append(String.format(Locale.ROOT, "%010d 00000 n \n", off));
        }
        pdf.append("trailer\n<< /Size ").append(objects.size() + 1).append(" /Root 1 0 R >>\n");
        pdf.append("startxref\n").append(xref).append("\n%%EOF\n");
        return pdf.toString().getBytes(StandardCharsets.ISO_8859_1);
    }
}
