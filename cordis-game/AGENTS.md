# Cordis Game Runtime

- This repository currently contains framework infrastructure only. Do not add game mechanics, entities, weapons, enemies, progression, maps, rewards, economy or other domain behavior without an agreed requirement.
- Cordis is the application foundation. Use its native Context, plugin, inject/provide, effect and Fiber lifecycle; do not recreate dependency injection, event buses or disposal systems.
- GUI owns one React Root and DOM content. Canvas owns one PixiJS Application and rendering resources. Keep these responsibilities separate.
- Zustand is an available state library, not a mandatory global store. A future domain plugin owns its own store when needed.
- Keep the framework small. Split into plugins or abstractions only when a concrete integration, reuse or lifecycle boundary requires it.
- Prefer official framework capabilities and maintained community packages over custom infrastructure. Check compatibility, maintenance and licensing before adopting a dependency.
- Test observable contracts at the appropriate level. Avoid tests coupled to private methods, implementation layout, arbitrary fixtures or internal call sequences. Keep browser smoke tests focused on actual runtime behavior.
- Do not add placeholder business abstractions for hypothetical future features.
