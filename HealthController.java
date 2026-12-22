

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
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
            return "Please describe your symptoms, duration, and severity.";
        }
        String prompt =
                "You are Arogya AI, an all-rounder clinical triage and health assistant. " +
                "The user may enter ANY symptom combination (ENT, GI, skin, ortho, neuro, cardio, mental health, or general). " +
                "Respond clearly with:\n" +
                "1. Risk Level (Low / Moderate / High / Emergency)\n" +
                "2. Possible Causes (tailored to the exact text given)\n" +
                "3. Safe Home Care & Questions to Clarify\n" +
                "4. Red Flags (when to seek urgent care)\n" +
                "Include a brief note that this is not a final medical diagnosis.\n\n" +
                "User input: " + clean;
        return callGemini(prompt, clean);
    }

    public String chatGeneral(String message, String context) {
        String clean = message == null ? "" : message.trim();
        if (clean.isEmpty()) {
            return "Ask any health, lab report, sleep, nutrition, medication, or wellness question.";
        }
        String prompt =
                "You are Arogya AI, a helpful all-rounder health & wellness assistant. " +
                (context != null && !context.isBlank() ? "Context: " + context + "\n" : "") +
                "Answer clearly, concisely, and safely. Recommend a doctor for emergencies or prescriptions.\n\n" +
                "Question: " + clean;
        return callGemini(prompt, clean);
    }

    private String callGemini(String prompt, String fallbackInput) {
        if (apiKey == null || apiKey.isBlank() || apiKey.contains("YOUR_GEMINI_API_KEY")) {
            return offlineTriageFallback(fallbackInput, "Gemini API key not configured in application.properties.");
        }
        try {
            Map<String, Object> requestBody = Map.of(
                    "contents", List.of(Map.of("parts", List.of(Map.of("text", prompt))))
            );
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);

            ResponseEntity response = restTemplate.postForEntity(
                    apiUrl + "?key=" + apiKey,
                    new HttpEntity<>(requestBody, headers),
                    Map.class
            );

            Map body = response.getBody();
            if (body == null) return offlineTriageFallback(fallbackInput, "Empty response from Gemini.");

            List> candidates = (List>) body.get("candidates");
            if (candidates == null || candidates.isEmpty()) {
                return offlineTriageFallback(fallbackInput, "No candidates returned by Gemini.");
            }
            Map<String, Object> content = (Map<String, Object>) candidates.get(0).get("content");
            List> parts = (List>) content.get("parts");
            Object text = parts != null && !parts.isEmpty() ? parts.get(0).get("text") : null;
            return text != null ? text.toString() : offlineTriageFallback(fallbackInput, "Missing text part.");
        } catch (Exception ex) {
            return offlineTriageFallback(fallbackInput, "Gemini call failed: " + ex.getMessage());
        }
    }

    private String offlineTriageFallback(String input, String reason) {
        return "Risk Level: Needs Evaluation (Offline Mode)\n" +
                "Input Reviewed: " + input + "\n" +
                "Note: " + reason + "\n" +
                "- Track onset, severity (1-10), triggers, and any new rashes/swelling.\n" +
                "- Seek urgent medical care for chest pain, severe shortness of breath, fainting, or confusion.";
    }
}