package com.arogya.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.web.client.HttpStatusCodeException;
import org.springframework.web.client.RestTemplate;

import java.util.*;

@Service
public class AIService {

    @Value("${gemini.api.key:}")
    private String apiKey;

    @Value("${gemini.api.url:https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent}")
    private String apiUrl;

    private final RestTemplate restTemplate = new RestTemplate();

    public String analyzeSymptoms(String symptoms) {
        String clean = symptoms == null ? "" : symptoms.trim();
        if (clean.isEmpty()) {
            return "Please enter symptoms, duration, and severity.";
        }
        String prompt =
                "You are Arogya AI, a clinical triage assistant. Answer specifically for these symptoms: " + clean + "\n" +
                "Format clearly:\n" +
                "1. Risk Level (Low / Moderate / High / Emergency)\n" +
                "2. Possible Causes\n" +
                "3. Home Care & Clarifying Questions\n" +
                "4. Red Flags\n" +
                "Keep it concise and note that this is not a final medical diagnosis.";
        return callGemini(prompt);
    }

    public String chatGeneral(String message, String context) {
        String clean = message == null ? "" : message.trim();
        if (clean.isEmpty()) {
            return "Ask a health, lab, sleep, nutrition, or medication question.";
        }
        String prompt =
                "You are Arogya AI, a concise health assistant.\n" +
                (context != null && !context.isBlank() ? "Context: " + context + "\n" : "") +
                "Question: " + clean;
        return callGemini(prompt);
    }

    private String callGemini(String prompt) {
        if (apiKey == null || apiKey.isBlank()) {
            return "Error: GEMINI_API_KEY is empty. Export it in terminal before running backend.";
        }
        try {
            Map<String, Object> requestBody = Map.of(
                    "contents", List.of(Map.of("parts", List.of(Map.of("text", prompt))))
            );
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);

            ResponseEntity<?> response = restTemplate.postForEntity(
                    apiUrl + "?key=" + apiKey.trim(),
                    new HttpEntity<>(requestBody, headers),
                    Map.class
            );

            if (!(response.getBody() instanceof Map<?, ?> body)) {
                return "Error: Empty response from Gemini.";
            }
            Object candidatesObj = body.get("candidates");
            if (!(candidatesObj instanceof List<?> candidates) || candidates.isEmpty()) {
                return "Error: No candidates in Gemini response: " + body;
            }
            if (!(candidates.get(0) instanceof Map<?, ?> firstCandidate)) {
                return "Error: Invalid candidate format.";
            }
            if (!(firstCandidate.get("content") instanceof Map<?, ?> content)) {
                return "Error: Missing content in Gemini response.";
            }
            Object partsObj = content.get("parts");
            if (!(partsObj instanceof List<?> parts) || parts.isEmpty()) {
                return "Error: Missing parts in Gemini response.";
            }
            if (!(parts.get(0) instanceof Map<?, ?> firstPart)) {
                return "Error: Invalid part format.";
            }
            Object text = firstPart.get("text");
            return text != null ? text.toString() : "Error: Empty text from Gemini.";
        } catch (HttpStatusCodeException ex) {
            return "Gemini HTTP " + ex.getStatusCode().value() + ": " + ex.getResponseBodyAsString();
        } catch (Exception ex) {
            return "Gemini request error: " + ex.getMessage();
        }
    }
}
