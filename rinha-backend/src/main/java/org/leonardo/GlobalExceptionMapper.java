package org.leonardo;

import jakarta.ws.rs.core.Response;              // ← JAX-RS padrão
import jakarta.ws.rs.ext.ExceptionMapper;
import jakarta.ws.rs.ext.Provider;

import java.nio.channels.ClosedChannelException;

import org.leonardo.dto.FraudScoreResponse;

@Provider
public class GlobalExceptionMapper implements ExceptionMapper<Throwable> {
    @Override
    public Response toResponse(Throwable exception) {

        if (exception instanceof ClosedChannelException ||
            (exception.getCause() != null && exception.getCause() instanceof ClosedChannelException) ||
            exception.getMessage() != null && exception.getMessage().contains("Connection was closed")) {

            System.err.println("🔌 Client disconnected - returning fallback");
            return Response.ok(new FraudScoreResponse(true, 0.0)).build();
        }

        System.err.println("⚠️ Unexpected error: " + exception.getClass().getSimpleName());
        return Response.ok(new FraudScoreResponse(true, 0.0)).build();
    }
}
