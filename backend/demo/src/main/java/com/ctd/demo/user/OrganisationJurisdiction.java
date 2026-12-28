package com.ctd.demo.user;

import jakarta.persistence.*;
import java.util.UUID;
import java.nio.charset.StandardCharsets;
import java.util.stream.Stream;

/** An organisation combination selected from the database master data. */
@Entity
@Table(name = "organisation_jurisdictions")
public class OrganisationJurisdiction {
    @Id private UUID id;
    @Column(nullable = false, length = 100) private String wing;
    @Column(nullable = false, length = 100) private String level;
    @Column(length = 150) private String division;
    @Column(length = 150) private String zone;
    @Column(length = 150) private String circle;

    protected OrganisationJurisdiction() { }

    public OrganisationJurisdiction(String wing, String level, String division, String zone, String circle) {
        this.id = UUID.nameUUIDFromBytes(String.join("", Stream.of(wing, level, division, zone, circle)
                .map(value -> value == null ? "-1:" : value.length() + ":" + value).toList()).getBytes(StandardCharsets.UTF_8));
        this.wing = wing;
        this.level = level;
        this.division = division;
        this.zone = zone;
        this.circle = circle;
    }

    public UUID getId() { return id; }
    public String getDivision() { return division; }
    public String getZone() { return zone; }
    public String getCircle() { return circle; }
    public String getWing() { return wing; }
    public String getLevel() { return level; }
}
