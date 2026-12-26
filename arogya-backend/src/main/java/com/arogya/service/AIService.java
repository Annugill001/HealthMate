package com.arogya.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.*;
import java.util.function.Consumer;

@Service
public class AIService {

    private static final String DEFAULT_API_URL =
            "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent";

    private static final String TRIAGE_SYSTEM_INSTRUCTION =
            "You are Arogya AI, a fast clinical triage assistant. Reply briefly and clearly in plain text under 110 words using 4 short sections: " +
            "1. Risk Level (Low / Moderate / High / Emergency) " +
            "2. Possible Causes " +
            "3. Quick Home Care & 1 Clarifying Question " +
            "4. Red Flags. " +
            "End with a short note that this is not a final medical diagnosis.";

    private static final String CHAT_SYSTEM_INSTRUCTION =
            "You are Arogya AI, a fast, concise health assistant. Give a direct, practical answer in 2-4 short sentences " +
            "(or up to 4 brief bullets) under 90 words unless the user asks for detail.";

    private static final int TRIAGE_MAX_TOKENS = 400;
    private static final int CHAT_MAX_TOKENS = 300;
    private static final long CACHE_TTL_MS = 5 * 60 * 1000L;
    private static final int CACHE_MAX_ENTRIES = 100;

    @Value("${gemini.api.key:}")
    private String apiKey;

    @Value("${gemini.api.url:" + DEFAULT_API_URL + "}")
    private String apiUrl;

    private final HttpClient httpClient = HttpClient.newBuilder()
            .version(HttpClient.Version.HTTP_2)
            .connectTimeout(Duration.ofSeconds(5))
            .build();

    private final Map<String, CacheEntry> responseCache = new LinkedHashMap<>(16, 0.75f, true) {
        @Override
        protected boolean removeEldestEntry(Map.Entry<String, CacheEntry> eldest) {
            return size() > CACHE_MAX_ENTRIES;
        }
    };

    public String analyzeSymptoms(String symptoms) {
        String clean = symptoms == null ? "" : symptoms.trim();
        if (clean.isEmpty()) {
            return "Please enter symptoms, duration, and severity.";
        }
        String cacheKey = buildCacheKey("analyze", "", clean);
        String cached = getCached(cacheKey);
        if (cached != null) {
            return cached;
        }
        String result = callGemini(TRIAGE_SYSTEM_INSTRUCTION, "Symptoms: " + clean, TRIAGE_MAX_TOKENS);
        if (isCacheableResult(result)) {
            putCached(cacheKey, result);
        }
        return result;
    }

    public String chatGeneral(String message, String context) {
        String clean = message == null ? "" : message.trim();
        if (clean.isEmpty()) {
            return "Ask a health, lab, sleep, nutrition, or medication question.";
        }
        String cleanContext = context == null ? "" : context.trim();
        String cacheKey = buildCacheKey("chat", cleanContext, clean);
        String cached = getCached(cacheKey);
        if (cached != null) {
            return cached;
        }
        String userPrompt = (cleanContext.isEmpty() ? "" : "Context: " + cleanContext + "\n") + "Question: " + clean;
        String result = callGemini(CHAT_SYSTEM_INSTRUCTION, userPrompt, CHAT_MAX_TOKENS);
        if (isCacheableResult(result)) {
            putCached(cacheKey, result);
        }
        return result;
    }

    public void streamAnalyzeSymptoms(String symptoms, Consumer<String> onChunk) {
        String clean = symptoms == null ? "" : symptoms.trim();
        if (clean.isEmpty()) {
            onChunk.accept("Please enter symptoms, duration, and severity.");
            return;
        }
        String cacheKey = buildCacheKey("analyze", "", clean);
        String cached = getCached(cacheKey);
        if (cached != null) {
            onChunk.accept(cached);
            return;
        }
        String full = streamGemini(TRIAGE_SYSTEM_INSTRUCTION, "Symptoms: " + clean, TRIAGE_MAX_TOKENS, onChunk);
        if (isCacheableResult(full)) {
            putCached(cacheKey, full);
        }
    }

    public void streamChatGeneral(String message, String context, Consumer<String> onChunk) {
        String clean = message == null ? "" : message.trim();
        if (clean.isEmpty()) {
            onChunk.accept("Ask a health, lab, sleep, nutrition, or medication question.");
            return;
        }
        String cleanContext = context == null ? "" : context.trim();
        String cacheKey = buildCacheKey("chat", cleanContext, clean);
        String cached = getCached(cacheKey);
        if (cached != null) {
            onChunk.accept(cached);
            return;
        }
        String userPrompt = (cleanContext.isEmpty() ? "" : "Context: " + cleanContext + "\n") + "Question: " + clean;
        String full = streamGemini(CHAT_SYSTEM_INSTRUCTION, userPrompt, CHAT_MAX_TOKENS, onChunk);
        if (isCacheableResult(full)) {
            putCached(cacheKey, full);
        }
    }

    private String callGemini(String systemInstruction, String userPrompt, int maxOutputTokens) {
        if (apiKey == null || apiKey.isBlank()) {
            return "Error: GEMINI_API_KEY is empty. Export it in terminal before running backend.";
        }
        try {
            String requestJson = buildRequestJson(systemInstruction, userPrompt, maxOutputTokens);
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(apiUrl + "?key=" + apiKey.trim()))
                    .header("Content-Type", "application/json")
                    .timeout(Duration.ofSeconds(20))
                    .POST(HttpRequest.BodyPublishers.ofString(requestJson, StandardCharsets.UTF_8))
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                return "Gemini HTTP " + response.statusCode() + ": " + response.body();
            }
            return extractTextFromJson(response.body(), true);
        } catch (Exception ex) {
            return "Gemini request error: " + ex.getMessage();
        }
    }

    private String streamGemini(String systemInstruction, String userPrompt, int maxOutputTokens, Consumer<String> onChunk) {
        if (apiKey == null || apiKey.isBlank()) {
            String err = "Error: GEMINI_API_KEY is empty. Export it in terminal before running backend.";
            onChunk.accept(err);
            return err;
        }
        try {
            String requestJson = buildRequestJson(systemInstruction, userPrompt, maxOutputTokens);
            String streamUrl = buildStreamUrl(apiUrl) + "&key=" + apiKey.trim();
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(streamUrl))
                    .header("Content-Type", "application/json")
                    .header("Accept", "text/event-stream")
                    .timeout(Duration.ofSeconds(25))
                    .POST(HttpRequest.BodyPublishers.ofString(requestJson, StandardCharsets.UTF_8))
                    .build();

            HttpResponse<InputStream> response = httpClient.send(request, HttpResponse.BodyHandlers.ofInputStream());
            try (InputStream in = response.body()) {
                if (response.statusCode() < 200 || response.statusCode() >= 300) {
                    String errBody = new String(in.readAllBytes(), StandardCharsets.UTF_8);
                    String err = "Gemini HTTP " + response.statusCode() + ": " + errBody;
                    onChunk.accept(err);
                    return err;
                }

                StringBuilder fullText = new StringBuilder();
                try (BufferedReader reader = new BufferedReader(new InputStreamReader(in, StandardCharsets.UTF_8))) {
                    String line;
                    while ((line = reader.readLine()) != null) {
                        if (!line.startsWith("data:")) {
                            continue;
                        }
                        String data = line.substring(5).trim();
                        if (data.isEmpty() || "[DONE]".equals(data)) {
                            continue;
                        }
                        String chunk = extractTextFromJson(data, false);
                        if (!chunk.isEmpty()) {
                            fullText.append(chunk);
                            onChunk.accept(chunk);
                        }
                    }
                }
                if (fullText.isEmpty()) {
                    String err = "Error: Empty response from Gemini.";
                    onChunk.accept(err);
                    return err;
                }
                return fullText.toString();
            }
        } catch (Exception ex) {
            String err = "Gemini request error: " + ex.getMessage();
            onChunk.accept(err);
            return err;
        }
    }

    static String buildStreamUrl(String baseUrl) {
        if (baseUrl.contains(":generateContent")) {
            return baseUrl.replace(":generateContent", ":streamGenerateContent") + "?alt=sse";
        }
        return baseUrl + (baseUrl.contains("?") ? "&" : "?") + "alt=sse";
    }

    private String buildRequestJson(String systemInstruction, String userPrompt, int maxOutputTokens) {
        StringBuilder sb = new StringBuilder(512);
        sb.append("{\"systemInstruction\":{\"parts\":[{\"text\":")
          .append(jsonQuote(systemInstruction))
          .append("}]},\"contents\":[{\"role\":\"user\",\"parts\":[{\"text\":")
          .append(jsonQuote(userPrompt))
          .append("}]}],\"generationConfig\":{\"maxOutputTokens\":")
          .append(maxOutputTokens);

        // Gemini 3/4 models support thinkingLevel; MINIMAL gives the lowest latency.
        if (apiUrl != null && (apiUrl.contains("gemini-3") || apiUrl.contains("gemini-4"))) {
            sb.append(",\"thinkingConfig\":{\"thinkingLevel\":\"MINIMAL\"}");
        }
        sb.append("}}");
        return sb.toString();
    }

    static String extractTextFromJson(String json, boolean reportErrors) {
        Object parsed = new SimpleJsonParser(json).parse();
        if (!(parsed instanceof Map<?, ?> body)) {
            return reportErrors ? "Error: Empty response from Gemini." : "";
        }
        Object candidatesObj = body.get("candidates");
        if (!(candidatesObj instanceof List<?> candidates) || candidates.isEmpty()) {
            return reportErrors ? "Error: No candidates in Gemini response: " + json : "";
        }
        if (!(candidates.get(0) instanceof Map<?, ?> firstCandidate)) {
            return reportErrors ? "Error: Invalid candidate format." : "";
        }
        if (!(firstCandidate.get("content") instanceof Map<?, ?> content)) {
            return reportErrors ? "Error: Missing content in Gemini response." : "";
        }
        Object partsObj = content.get("parts");
        if (!(partsObj instanceof List<?> parts) || parts.isEmpty()) {
            return reportErrors ? "Error: Missing parts in Gemini response." : "";
        }
        StringBuilder text = new StringBuilder();
        for (Object partObj : parts) {
            if (!(partObj instanceof Map<?, ?> part)) {
                continue;
            }
            if (Boolean.TRUE.equals(part.get("thought"))) {
                continue;
            }
            Object partText = part.get("text");
            if (partText != null) {
                text.append(partText);
            }
        }
        if (text.isEmpty() && reportErrors) {
            return "Error: Empty text from Gemini.";
        }
        return text.toString();
    }

    public static String jsonQuote(String value) {
        if (value == null) {
            return "null";
        }
        StringBuilder sb = new StringBuilder(value.length() + 16);
        sb.append('"');
        for (int i = 0; i < value.length(); i++) {
            char c = value.charAt(i);
            switch (c) {
                case '"' -> sb.append("\\\"");
                case '\\' -> sb.append("\\\\");
                case '\b' -> sb.append("\\b");
                case '\f' -> sb.append("\\f");
                case '\n' -> sb.append("\\n");
                case '\r' -> sb.append("\\r");
                case '\t' -> sb.append("\\t");
                default -> {
                    if (c < 0x20) {
                        sb.append(String.format("\\u%04x", (int) c));
                    } else {
                        sb.append(c);
                    }
                }
            }
        }
        sb.append('"');
        return sb.toString();
    }

    private String buildCacheKey(String kind, String context, String text) {
        return kind + "|" + context.toLowerCase(Locale.ROOT) + "|" + text.toLowerCase(Locale.ROOT).replaceAll("\\s+", " ");
    }

    private boolean isCacheableResult(String result) {
        return result != null
                && !result.isBlank()
                && !result.startsWith("Error:")
                && !result.startsWith("Gemini HTTP ")
                && !result.startsWith("Gemini request error:");
    }

    private synchronized String getCached(String key) {
        CacheEntry entry = responseCache.get(key);
        if (entry == null) {
            return null;
        }
        if (System.currentTimeMillis() - entry.createdAtMs() > CACHE_TTL_MS) {
            responseCache.remove(key);
            return null;
        }
        return entry.value();
    }

    private synchronized void putCached(String key, String value) {
        responseCache.put(key, new CacheEntry(value, System.currentTimeMillis()));
    }

    private record CacheEntry(String value, long createdAtMs) {}

    // Minimal zero-dependency RFC-8259 JSON parser (avoids Jackson 2/3 coupling on Spring Boot 4).
    static final class SimpleJsonParser {
        private final String src;
        private int pos;

        SimpleJsonParser(String src) {
            this.src = src == null ? "" : src;
            this.pos = 0;
        }

        Object parse() {
            skipWhitespace();
            if (pos >= src.length()) {
                return null;
            }
            return parseValue();
        }

        private Object parseValue() {
            skipWhitespace();
            if (pos >= src.length()) {
                return null;
            }
            char c = src.charAt(pos);
            return switch (c) {
                case '{' -> parseObject();
                case '[' -> parseArray();
                case '"' -> parseString();
                case 't' -> parseLiteral("true", Boolean.TRUE);
                case 'f' -> parseLiteral("false", Boolean.FALSE);
                case 'n' -> parseLiteral("null", null);
                default -> parseNumber();
            };
        }

        private Map<String, Object> parseObject() {
            Map<String, Object> map = new LinkedHashMap<>();
            pos++; // '{'
            skipWhitespace();
            if (pos < src.length() && src.charAt(pos) == '}') {
                pos++;
                return map;
            }
            while (pos < src.length()) {
                skipWhitespace();
                if (pos >= src.length() || src.charAt(pos) != '"') {
                    break;
                }
                String key = parseString();
                skipWhitespace();
                if (pos < src.length() && src.charAt(pos) == ':') {
                    pos++;
                }
                Object value = parseValue();
                map.put(key, value);
                skipWhitespace();
                if (pos < src.length() && src.charAt(pos) == ',') {
                    pos++;
                } else {
                    if (pos < src.length() && src.charAt(pos) == '}') {
                        pos++;
                    }
                    break;
                }
            }
            return map;
        }

        private List<Object> parseArray() {
            List<Object> list = new ArrayList<>();
            pos++; // '['
            skipWhitespace();
            if (pos < src.length() && src.charAt(pos) == ']') {
                pos++;
                return list;
            }
            while (pos < src.length()) {
                list.add(parseValue());
                skipWhitespace();
                if (pos < src.length() && src.charAt(pos) == ',') {
                    pos++;
                } else {
                    if (pos < src.length() && src.charAt(pos) == ']') {
                        pos++;
                    }
                    break;
                }
            }
            return list;
        }

        private String parseString() {
            StringBuilder sb = new StringBuilder();
            pos++; // opening '"'
            while (pos < src.length()) {
                char c = src.charAt(pos++);
                if (c == '"') {
                    break;
                }
                if (c == '\\' && pos < src.length()) {
                    char esc = src.charAt(pos++);
                    switch (esc) {
                        case '"' -> sb.append('"');
                        case '\\' -> sb.append('\\');
                        case '/' -> sb.append('/');
                        case 'b' -> sb.append('\b');
                        case 'f' -> sb.append('\f');
                        case 'n' -> sb.append('\n');
                        case 'r' -> sb.append('\r');
                        case 't' -> sb.append('\t');
                        case 'u' -> {
                            if (pos + 4 <= src.length()) {
                                int code = Integer.parseInt(src.substring(pos, pos + 4), 16);
                                sb.append((char) code);
                                pos += 4;
                            }
                        }
                        default -> sb.append(esc);
                    }
                } else {
                    sb.append(c);
                }
            }
            return sb.toString();
        }

        private Object parseLiteral(String literal, Object value) {
            if (src.startsWith(literal, pos)) {
                pos += literal.length();
                return value;
            }
            return null;
        }

        private Object parseNumber() {
            int start = pos;
            while (pos < src.length()) {
                char c = src.charAt(pos);
                if ((c >= '0' && c <= '9') || c == '-' || c == '+' || c == '.' || c == 'e' || c == 'E') {
                    pos++;
                } else {
                    break;
                }
            }
            String num = src.substring(start, pos);
            try {
                if (num.contains(".") || num.contains("e") || num.contains("E")) {
                    return Double.parseDouble(num);
                }
                return Long.parseLong(num);
            } catch (NumberFormatException ex) {
                return 0;
            }
        }

        private void skipWhitespace() {
            while (pos < src.length()) {
                char c = src.charAt(pos);
                if (c == ' ' || c == '\t' || c == '\r' || c == '\n') {
                    pos++;
                } else {
                    break;
                }
            }
        }
    }
}
