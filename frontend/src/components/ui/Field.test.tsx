import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Field } from "./Field.tsx";
import { Input } from "./Input.tsx";

describe("Field", () => {
  it("labels its input and describes it with the hint", () => {
    render(
      <Field label="Email" hint="We'll never share it">
        <Input />
      </Field>,
    );
    const input = screen.getByLabelText("Email");
    expect(input).toHaveAccessibleDescription("We'll never share it");
    expect(input).not.toHaveAttribute("aria-invalid");
  });

  it("marks the input invalid and describes it with the error instead of the hint", () => {
    render(
      <Field label="Email" hint="We'll never share it" error="Enter a valid email">
        <Input />
      </Field>,
    );
    const input = screen.getByLabelText("Email");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription("Enter a valid email");
  });
});
