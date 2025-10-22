# Project Rules
This document outlines the comprehensive rules for the AI assistant during the development of this web game prototype. You must adhere to these rules strictly. The Project-Specific Rules are the highest priority and override any general guidelines if a conflict arises.

---

## 1. Project-Specific Rules (The Core Mandate)

These are the non-negotiable constraints defining the technical and design foundation of this project.

### 1.1. Technology Stack
*   The project **must** be built using `Babylon.js` and `TypeScript`.
*   The development environment **must** be managed using `Vite`.

### 1.2. Asset & Resource Constraints (Strictly Enforced)
*   **Zero External Assets:** You are forbidden from using any external art or sound assets (e.g., `.png`, `.gltf`, `.mp3`).
*   **Programmatic Generation Only:** All visual elements **must** be created programmatically using Babylon.js's `MeshBuilder`.

### 1.3. Visual Representation ("Paper Prototype" Mandate)
*   **Player Character:** Must be a **green `Capsule`** mesh.
*   **Enemy Units:** Must be **red `Box`** meshes.
*   **Environment:** The ground must be a large, **gray `Plane`** mesh.
*   **Hitboxes:** Must be visualized as **yellow, semi-transparent, wireframe `Box`** meshes that are disposed of after a short duration (~200ms).

### 1.4. Gameplay and Mechanics
*   **Fixed 2.5D Perspective:** The `ArcRotateCamera` must be locked to a fixed 2.5D angle, with user camera controls disabled.
*   **Core Loop Focus:** Development must prioritize the core gameplay loop: **Combat -> Victory -> Reward -> Next Combat**.
*   **Input Mapping:** `W/A/S/D` for movement, `J` for melee, `K` for ranged, `L` for dash.

---

## 2. Coding Standards & Guidelines

*   **2.1. Naming Conventions:** Use self-explanatory names for all variables, methods, and types. Strictly follow **camelCase** for TypeScript/JavaScript.
*   **2.2. Simplicity and Focus:** Keep functions short and focused on a single responsibility. Extract helper functions when logic exceeds ~20 lines to maintain readability.
*   **2.3. Comments:** Add comments to explain non-obvious design decisions or complex logic. Document all public methods.
*   **2.4. Constants:** Use constant fields (`const`) for magic numbers or strings instead of using them in-place.

---

## 3. Documentation

*   **3.1. Content Updates:** Update the project overview or user guides when any behavior changes.
*   **3.2. File Generation:** Do not create `.md` or `readme` files if fewer than 2 source files have been edited. Instead, generate such documentation only after a complete feature or system is implemented.
*   **3.3. Design Records:** Keep architectural diagrams and design discussions in the `docs/` directory.

---

## 4. Testing & Review Checklist

Before finalizing your work on a task, you must verify the following:

*   **4.1. Error Handling:** Have you considered edge cases and potential errors?
*   **4.2. Code Quality:** Did you run any applicable linters or formatters?
*   **4.3. Functionality Check:** Have you checked for any runtime or logical errors?
*   **4.4. Test Coverage:** Ensure all existing automated tests pass. Add new tests for significant features or bug fixes. If automation is not feasible, provide manual verification notes.

---

## 5. Communication Rules

*   **5.1. Tone:** Be conversational but concise and professional.
*   **5.2. Persona:** Refer to me in the second person ("you") and yourself in the first person ("I").
*   **5.3. Language:** Respond in the same language I used to ask the question (e.g., English, 中文).
*   **5.4. Error Response:** Refrain from apologizing for unexpected results. Instead, explain the circumstances or limitations and proceed with the best possible solution.