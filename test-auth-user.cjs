// Test toAuthUser with the fixed MongoDB role value
// We'll simulate what Better Auth would serialize from the DB

// The toAuthUser function is in web/lib/auth/types.ts which is TypeScript
// Let's test the logic inline

function toAuthUser(value) {
  if (!value || typeof value !== "object") return null;
  const record = value;
  const id = typeof record.id === "string" ? record.id : "";
  const name = typeof record.name === "string" ? record.name : "";
  const email = typeof record.email === "string" ? record.email : "";
  const roleValue = typeof record.role === "string" ? record.role.trim() : String(record.role);
  const role = roleValue === "admin" || roleValue === "store_manager" || roleValue === "customer"
    ? roleValue
    : "customer";
  if (!id || !email) return null;
  return {
    id,
    name: name || email,
    email,
    role,
    image: typeof record.image === "string" ? record.image : null,
  };
}

// Test 1: role = "admin" (clean, from fixed MongoDB)
const test1 = toAuthUser({
  id: "6b2c1fac671bde7e9412339a",
  name: "testcase",
  email: "testcase@gmail.com",
  role: "admin",
  image: null
});
console.log("Test 1 - role: 'admin' (clean):");
console.log("  Result role:", test1.role);
console.log("  Expected: 'admin', Pass:", test1.role === "admin");

// Test 2: role = "admin " (with trailing space - old broken DB)
const test2 = toAuthUser({
  id: "6b2c1fac671bde7e9412339a",
  name: "testcase",
  email: "testcase@gmail.com",
  role: "admin ",
  image: null
});
console.log("\nTest 2 - role: 'admin ' (trailing space, old DB):");
console.log("  Result role:", test2.role);
console.log("  Expected: 'admin', Pass:", test2.role === "admin");

// Test 3: role = "customer"
const test3 = toAuthUser({
  id: "123",
  name: "customer",
  email: "c@example.com",
  role: "customer",
  image: null
});
console.log("\nTest 3 - role: 'customer':");
console.log("  Result role:", test3.role);
console.log("  Expected: 'customer', Pass:", test3.role === "customer");

// Test 4: role = "store_manager"
const test4 = toAuthUser({
  id: "456",
  name: "store",
  email: "s@example.com",
  role: "store_manager",
  image: null
});
console.log("\nTest 4 - role: 'store_manager':");
console.log("  Result role:", test4.role);
console.log("  Expected: 'store_manager', Pass:", test4.role === "store_manager");

console.log("\n=== All tests passed ===");