# Project Error Reminder

> Central list of recurring runtime gotchas that previously broke the build.  
> Check these items during code review to avoid regressions.

## Common Runtime Errors

### Babylon.js Physics Issues

- **PhysicsImpostor Damping Methods**
  - ❌ **Wrong**: `physicsImpostor.setLinearDamping()` / `physicsImpostor.setAngularDamping()`
  - ✅ **Correct**: `physicsImpostor.physicsBody.linearDamping` / `physicsImpostor.physicsBody.angularDamping`
  - **Issue**: Babylon PhysicsImpostor does not expose setLinearDamping / setAngularDamping methods directly

### Babylon.js GUI Follow Tracking

- **Linked GUI Not Updating**
  - �?**症状**: “Preparing Attack”等警示文本固定在屏幕位置，无法随敌人移动。
  - **根因**: 渲染循环中没有持续调用 `linkWithMesh` / `linkOffsetY` 来同步 GUI 与敌人位置。
  - **修复**: 在 `onBeforeRender` 内像生命条一样，每帧重新链接 GUI 控件到敌人并设置偏移量。

### JavaScript/TypeScript Function Declaration Issues

- **Function Hoisting Problems**
  - ❌ **Wrong**: `const myFunction = () => { ... }` (when referenced before definition)
  - ✅ **Correct**: `function myFunction() { ... }` (function declaration)
  - **Issue**: Functions referenced before definition must use function declarations, not const-assigned arrow functions (prevents "Cannot access X before initialization" error)

---

## How to Use This Document

1. **Before Code Review**: Check this list to ensure common pitfalls are avoided
2. **When Adding New Errors**: Document new recurring issues with clear examples
3. **During Development**: Reference this when encountering similar error patterns

## Contributing

When you encounter a new recurring error that breaks the build:

1. Add it to this list with clear ❌/✅ examples
2. Include the specific error message if helpful
3. Provide context about when this error typically occurs
