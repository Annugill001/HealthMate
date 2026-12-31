package com.arogya.controller;

import com.arogya.service.AIService;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@RestController
@RequestMapping("/api")
@CrossOrigin(origins = "*")
public class HealthController {

    private final AIService aiService;
    private final ExecutorService streamExecutor = Executors.newVirtualThreadPerTaskExecutor();

    public HealthController(AIService aiService) {
        this.aiService = aiService;
    }

    @GetMapping("/health")
    public Map<String, String> health() {
        return Map.of("status", "ok");
    }

    @PostMapping({"/symptoms/analyze", "/ai/analyze"})
    public Map<String, String> analyze(@RequestBody Map<String, String> payload) {
        String symptoms = payload.getOrDefault("symptoms", "");
        return Map.of("response", aiService.analyzeSymptoms(symptoms));
    }

    @PostMapping({"/support/chat", "/ai/chat"})
    public Map<String, String> chat(@RequestBody Map<String, String> payload) {
        String message = payload.getOrDefault("message", payload.getOrDefault("symptoms", ""));
        String context = payload.getOrDefault("context", "");
        return Map.of("response", aiService.chatGeneral(message, context));
    }

    @PostMapping(value = {"/symptoms/analyze/stream", "/ai/analyze/stream"}, produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter analyzeStream(@RequestBody Map<String, String> payload) {
        String symptoms = payload.getOrDefault("symptoms", "");
        return startStream(emitter -> aiService.streamAnalyzeSymptoms(symptoms, chunk -> sendChunk(emitter, chunk)));
    }

    @PostMapping(value = {"/support/chat/stream", "/ai/chat/stream"}, produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter chatStream(@RequestBody Map<String, String> payload) {
        String message = payload.getOrDefault("message", payload.getOrDefault("symptoms", ""));
        String context = payload.getOrDefault("context", "");
        return startStream(emitter -> aiService.streamChatGeneral(message, context, chunk -> sendChunk(emitter, chunk)));
    }

    private SseEmitter startStream(StreamTask task) {
        SseEmitter emitter = new SseEmitter(30_000L);
        streamExecutor.execute(() -> {
            try {
                task.run(emitter);
                emitter.send(SseEmitter.event().name("done").data("ok"));
                emitter.complete();
            } catch (Exception ex) {
                try {
                    emitter.completeWithError(ex);
                } catch (Exception ignored) {
                }
            }
        });
        return emitter;
    }

    private void sendChunk(SseEmitter emitter, String chunk) {
        try {
            emitter.send(SseEmitter.event().data(Map.of("chunk", chunk)));
        } catch (IOException ex) {
            throw new RuntimeException("Client disconnected", ex);
        }
    }

    @FunctionalInterface
    private interface StreamTask {
        void run(SseEmitter emitter);
    }
}
