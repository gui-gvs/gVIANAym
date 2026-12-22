"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSessionGuard } from "@/ui/patterns/auth/use-session-guard";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useState, type FormEvent } from "react";
import { Button } from "@/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/ui/components/card";
import { Input } from "@/ui/components/input";
import { FormField } from "@/ui/patterns/form-field";
import { FormAlert } from "@/ui/patterns/form-feedback";
import { EmptyState, ErrorState, LoadingState } from "@/ui/patterns/state-message";
import { ApiError, apiRequest } from "@/shared/http/api-client";
import type { MeasurementView } from "@/shared/contracts/evolution";

type Mode = { kind: "student" } | { kind: "trainer"; studentId: string };

const fieldLabels: Array<{ key: keyof MeasurementView; label: string; unit: string }> = [
  { key: "weightKg", label: "Peso", unit: "kg" },
  { key: "heightCm", label: "Altura", unit: "cm" },
  { key: "chestCm", label: "Peitoral", unit: "cm" },
  { key: "waistCm", label: "Cintura", unit: "cm" },
  { key: "hipCm", label: "Quadril", unit: "cm" },
  { key: "armCm", label: "Braço", unit: "cm" },
  { key: "thighCm", label: "Coxa", unit: "cm" },
];

function keyOf(mode: Mode) {
  return mode.kind === "student"
    ? ["me", "measurements"]
    : ["trainer", "students", mode.studentId, "measurements"];
}

function pathOf(mode: Mode) {
  return mode.kind === "student"
    ? "/me/measurements"
    : `/trainer/students/${mode.studentId}/measurements`;
}

function messageOf(cause: unknown): string {
  return cause instanceof ApiError ? cause.message : "Não foi possível salvar. Tente novamente.";
}

/**
 * Evolução do aluno: histórico, gráficos com dados reais e, para o aluno,
 * registro de medidas (REQUISITOS §14). O personal vê somente com vínculo ativo.
 */
export function EvolutionSection({ mode }: { mode: Mode }) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: keyOf(mode),
    queryFn: () => apiRequest<{ measurements: MeasurementView[] }>(pathOf(mode)),
  });
  useSessionGuard(query.error);
  const refresh = () => queryClient.invalidateQueries({ queryKey: keyOf(mode) });

  return (
    <div className="flex flex-col gap-6">
      {mode.kind === "student" ? <MeasurementForm onSaved={refresh} /> : null}

      {query.isPending ? (
        <LoadingState title="Carregando evolução…" />
      ) : query.isError ? (
        <ErrorState
          action={
            <Button variant="outline" onClick={() => query.refetch()}>
              Tentar novamente
            </Button>
          }
        />
      ) : query.data.measurements.length === 0 ? (
        <EmptyState
          title="Nenhuma medida registrada"
          description="Os gráficos aparecem após o primeiro registro."
        />
      ) : (
        <>
          <WeightChart measurements={query.data.measurements} />
          <MeasurementTable
            measurements={query.data.measurements}
            canDelete={mode.kind === "student"}
            onChanged={refresh}
          />
        </>
      )}
    </div>
  );
}

function WeightChart({ measurements }: { measurements: MeasurementView[] }) {
  const data = [...measurements]
    .reverse()
    .filter((m) => m.weightKg !== null)
    .map((m) => ({ date: m.recordedOn, weight: m.weightKg }));

  const waist = [...measurements]
    .reverse()
    .filter((m) => m.waistCm !== null)
    .map((m) => ({ date: m.recordedOn, waist: m.waistCm }));

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Peso (kg)</CardTitle>
        </CardHeader>
        <CardContent>
          {data.length < 2 ? (
            <p className="text-muted-foreground text-sm">
              Registre pelo menos duas medidas de peso para ver o gráfico.
            </p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" />
                  <YAxis domain={["auto", "auto"]} />
                  <Tooltip />
                  <Line type="monotone" dataKey="weight" name="Peso" stroke="#D71920" dot />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Cintura (cm)</CardTitle>
        </CardHeader>
        <CardContent>
          {waist.length < 2 ? (
            <p className="text-muted-foreground text-sm">
              Registre pelo menos duas medidas de cintura para ver o gráfico.
            </p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={waist}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" />
                  <YAxis domain={["auto", "auto"]} />
                  <Tooltip />
                  <Line type="monotone" dataKey="waist" name="Cintura" stroke="#151515" dot />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function MeasurementTable({
  measurements,
  canDelete,
  onChanged,
}: {
  measurements: MeasurementView[];
  canDelete: boolean;
  onChanged: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const remove = useMutation({
    mutationFn: (id: string) =>
      apiRequest(`/me/measurements/${id}`, { method: "DELETE", body: {} }),
    onSuccess: () => {
      setError(null);
      onChanged();
    },
    onError: (cause) => setError(messageOf(cause)),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Histórico de medidas</CardTitle>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left">
              <th className="py-2 pr-4">Data</th>
              {fieldLabels.map((field) => (
                <th key={field.key} className="py-2 pr-4">
                  {field.label}
                </th>
              ))}
              {canDelete ? <th className="py-2" /> : null}
            </tr>
          </thead>
          <tbody>
            {measurements.map((m) => (
              <tr key={m.id} className="border-t">
                <td className="py-2 pr-4">{m.recordedOn}</td>
                {fieldLabels.map((field) => (
                  <td key={field.key} className="py-2 pr-4">
                    {m[field.key] === null ? "—" : `${m[field.key]} ${field.unit}`}
                  </td>
                ))}
                {canDelete ? (
                  <td className="py-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => remove.mutate(m.id)}
                      disabled={remove.isPending}
                    >
                      Remover
                    </Button>
                  </td>
                ) : null}
              </tr>
            ))}
          </tbody>
        </table>
        <FormAlert message={error} />
      </CardContent>
    </Card>
  );
}

function MeasurementForm({ onSaved }: { onSaved: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const [recordedOn, setRecordedOn] = useState(() => new Date().toISOString().slice(0, 10));
  const [values, setValues] = useState<Record<string, string>>({});

  const save = useMutation({
    mutationFn: () => {
      const body: Record<string, unknown> = { recordedOn };
      for (const field of fieldLabels) {
        const raw = values[field.key];
        if (raw && raw.trim() !== "") body[field.key] = Number(raw.replace(",", "."));
      }
      return apiRequest("/me/measurements", { method: "POST", body });
    },
    onSuccess: () => {
      setValues({});
      setError(null);
      onSaved();
    },
    onError: (cause) => setError(messageOf(cause)),
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    save.mutate();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Registrar medidas</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="grid gap-4 md:grid-cols-4">
          <FormField id="measure-date" label="Data">
            <Input
              type="date"
              value={recordedOn}
              onChange={(e) => setRecordedOn(e.target.value)}
              required
            />
          </FormField>
          {fieldLabels.map((field) => (
            <FormField
              key={field.key}
              id={`measure-${field.key}`}
              label={`${field.label} (${field.unit})`}
            >
              <Input
                type="number"
                inputMode="decimal"
                step="0.1"
                value={values[field.key] ?? ""}
                onChange={(e) => setValues((prev) => ({ ...prev, [field.key]: e.target.value }))}
              />
            </FormField>
          ))}
          <div className="md:col-span-4">
            <FormAlert message={error} />
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? "Salvando…" : "Registrar"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
