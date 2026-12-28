package com.ctd.demo.config;

import java.util.Arrays;
import java.util.List;
import java.util.stream.Stream;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/** The API and live chat must accept the same configured browser origins. */
@Component
public class FrontendOrigins {
    private final List<String> origins;

    public FrontendOrigins(@Value("${app.cors.allowed-origins}") String primary,
                           @Value("${app.cors.additional-frontend-origin:}") String additional) {
        origins = Stream.of(primary, additional)
                .flatMap(value -> Arrays.stream(value.split(",")))
                .map(String::trim)
                .filter(value -> !value.isEmpty())
                .distinct()
                .toList();
    }

    public List<String> values() {
        return origins;
    }
}
