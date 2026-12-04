package com.showroom.model;

/** A body paint choice. The hex value and finish drive the 3D material in the browser. */
public class PaintOption implements Priceable {
    private final String id;
    private final String name;
    private final String hex;
    private final String finish;
    private final long price;

    public PaintOption(String id, String name, String hex, String finish, long price) {
        this.id = id;
        this.name = name;
        this.hex = hex;
        this.finish = finish;
        this.price = price;
    }

    public String getId() { return id; }
    public String getName() { return name; }
    public String getHex() { return hex; }
    public String getFinish() { return finish; }
    @Override public long getPrice() { return price; }
}
