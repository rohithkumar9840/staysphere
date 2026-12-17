package com.staysphere;

import io.jsonwebtoken.*;
import io.jsonwebtoken.security.Keys;
import jakarta.servlet.*;
import jakarta.servlet.http.*;
import java.io.IOException;
import java.util.*;
import javax.crypto.SecretKey;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.*;
import org.springframework.http.*;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.*;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

@Component
class Jwt {
  private final SecretKey key;
  Jwt(@Value("${jwt.secret}") String s) { key = Keys.hmacShaKeyFor(s.getBytes()); }
  String create(User u) {
    return Jwts.builder().subject(u.email).claim("role", u.role)
      .expiration(new Date(System.currentTimeMillis() + 86_400_000)).signWith(key).compact();
  }
  Claims read(String t) { return Jwts.parser().verifyWith(key).build().parseSignedClaims(t).getPayload(); }
}

@Configuration
class Security {
  @Bean PasswordEncoder encoder() { return new BCryptPasswordEncoder(); }

  @Bean SecurityFilterChain chain(HttpSecurity http, Jwt jwt) throws Exception {
    var filter = new OncePerRequestFilter() {
      protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain next)
          throws ServletException, IOException {
        String h = req.getHeader("Authorization");
        if (h != null && h.startsWith("Bearer ")) try {
          var c = jwt.read(h.substring(7));
          SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(
            c.getSubject(), null, List.of(new SimpleGrantedAuthority("ROLE_" + c.get("role")))));
        } catch (JwtException e) { SecurityContextHolder.clearContext(); }
        next.doFilter(req, res);
      }
    };
    return http.csrf(c -> c.disable())
      .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
      .exceptionHandling(e -> e.authenticationEntryPoint(new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED)))
      .authorizeHttpRequests(a -> a
        .requestMatchers("/api/auth/**", "/error").permitAll()
        .requestMatchers(HttpMethod.GET, "/api/rooms", "/api/ratings").permitAll()
        .requestMatchers(HttpMethod.POST, "/api/rooms").hasRole("ADMIN")
        .requestMatchers(HttpMethod.GET, "/api/bookings").hasRole("ADMIN")
        .anyRequest().authenticated())
      .addFilterBefore(filter, UsernamePasswordAuthenticationFilter.class)
      .build();
  }
}
