package com.arogya.controller;

import com.arogya.service.AIService;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api")
@CrossOrigin(origins = "*")
public class HealthController {

    private final AIService aiService;

    public HealthController(AIService aiService) {
        this.aiService = aiService;
    }

    @PostMapping("/ai/analyze")
    public Map<String, String> analyze(@RequestBody Map<String, String> payload) {
        String symptoms = payload.getOrDefault("symptoms", "");
        return Map.of("response", aiService.analyzeSymptoms(symptoms));
    }

    @PostMapping("/ai/chat")
    public Map<String, String> chat(@RequestBody Map<String, String> payload) {
        String message = payload.getOrDefault("message", payload.getOrDefault("symptoms", ""));
        String context = payload.getOrDefault("context", "");
        return Map.of("response", aiService.chatGeneral(message, context));
    }
}
