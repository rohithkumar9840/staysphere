package com.staysphere;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.*;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.security.crypto.password.PasswordEncoder;

@SpringBootApplication
public class App {
  public static void main(String[] args) { SpringApplication.run(App.class, args); }

  @Bean CommandLineRunner seed(Users users, Rooms rooms, PasswordEncoder enc,
                               @Value("${admin.password}") String pw) {
    return args -> {
      if (users.findByEmail("admin@staysphere.local").isEmpty())
        users.save(new User("admin@staysphere.local", enc.encode(pw), "ADMIN"));
      if (rooms.count() == 0) {
        rooms.save(new Room("Garden Single", 1, 1800));
        rooms.save(new Room("Courtyard Double", 2, 3200));
        rooms.save(new Room("Family Suite", 4, 5600));
      }
    };
  }
}
