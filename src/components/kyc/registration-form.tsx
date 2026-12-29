import { useState, type ReactNode } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircle } from "lucide-react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { errorMessage } from "@/lib/error-message";
import { SAMPLES } from "@/lib/kyc/samples";
import { registrationSchema, type RegistrationInput } from "@/lib/kyc/schemas";
import { InlineError } from "./states";

const ACCOUNTS: { value: RegistrationInput["accountType"]; label: string; text: string }[] = [
  { value: "everyday", label: "Everyday", text: "Daily spending" },
  { value: "savings", label: "Savings", text: "Money set aside" },
  { value: "business", label: "Business", text: "Company banking" },
];

function Field({ id, label, error, className, children }: { id: string; label: string; error?: string | undefined; className?: string; children: ReactNode }) {
  return (
    <div className={className}>
      <Label htmlFor={id}>{label}</Label>
      <div className="mt-2">{children}</div>
      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

export function RegistrationForm({ onSubmit }: { onSubmit: (input: RegistrationInput) => Promise<void> }) {
  const form = useForm<RegistrationInput>({
    resolver: zodResolver(registrationSchema),
    defaultValues: { fullName: "", dateOfBirth: "", email: "", phone: "", address: "", city: "", accountType: "everyday" },
  });
  const [failure, setFailure] = useState<string | null>(null);
  const { errors, isSubmitting } = form.formState;

  const text = (name: Exclude<keyof RegistrationInput, "accountType">) => ({
    id: name,
    "aria-invalid": Boolean(errors[name]),
    "aria-describedby": errors[name] ? `${name}-error` : undefined,
    ...form.register(name),
  });
  const fillSample = (id: string) => {
    const sample = SAMPLES.find((item) => item.id === id);
    if (sample) form.reset({ ...sample.person, accountType: form.getValues("accountType") });
  };
  const submit = form.handleSubmit(async (input) => {
    setFailure(null);
    try {
      await onSubmit(input);
    } catch (error) {
      setFailure(errorMessage(error, "We couldn't save your application. Try again."));
    }
  });

  return (
    <form onSubmit={submit} noValidate className="space-y-7">
      <div className="rounded-lg bg-primary-soft p-4">
        <Label htmlFor="sample-person">Start with a sample person</Label>
        <p className="mt-1 text-sm text-muted-foreground">Fills the form with invented details that match one of the sample documents.</p>
        <Select onValueChange={fillSample}>
          <SelectTrigger id="sample-person" className="mt-3 bg-background sm:max-w-xs">
            <SelectValue placeholder="Choose a person" />
          </SelectTrigger>
          <SelectContent>
            {SAMPLES.map((sample) => (
              <SelectItem key={sample.id} value={sample.id}>
                {sample.person.fullName}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="fullName" label="Full name" error={errors.fullName?.message}>
          <Input {...text("fullName")} autoComplete="off" />
        </Field>
        <Field id="dateOfBirth" label="Date of birth" error={errors.dateOfBirth?.message}>
          <Input {...text("dateOfBirth")} type="date" />
        </Field>
        <Field id="email" label="Email" error={errors.email?.message}>
          <Input {...text("email")} type="email" autoComplete="off" />
        </Field>
        <Field id="phone" label="Phone" error={errors.phone?.message}>
          <Input {...text("phone")} type="tel" autoComplete="off" />
        </Field>
        <Field id="address" label="Street address" error={errors.address?.message}>
          <Input {...text("address")} autoComplete="off" />
        </Field>
        <Field id="city" label="City" error={errors.city?.message}>
          <Input {...text("city")} autoComplete="off" />
        </Field>
      </div>

      <fieldset>
        <legend className="text-sm font-medium">Account</legend>
        <div className="mt-2 grid gap-3 sm:grid-cols-3">
          {ACCOUNTS.map((account) => (
            <label
              key={account.value}
              className="cursor-pointer rounded-md border border-input p-3.5 transition-colors hover:bg-accent has-checked:border-primary has-checked:bg-primary-soft has-focus-visible:ring-2 has-focus-visible:ring-ring has-focus-visible:ring-offset-2"
            >
              <input type="radio" value={account.value} className="sr-only" {...form.register("accountType")} />
              <span className="block font-medium">{account.label}</span>
              <span className="block text-sm text-muted-foreground">{account.text}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {failure && <InlineError message={failure} />}
      <Button type="submit" size="lg" disabled={isSubmitting} className="w-full sm:w-auto">
        {isSubmitting && <LoaderCircle className="animate-spin" aria-hidden="true" />}
        {isSubmitting ? "Saving" : "Continue to document"}
      </Button>
    </form>
  );
}
