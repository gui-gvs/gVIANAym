"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSessionGuard } from "@/ui/patterns/auth/use-session-guard";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useState, type FormEvent } from "react";
import { Minus, Ruler, Scale, TrendingDown, TrendingUp, Trash2 } from "lucide-react";
import { Button } from "@/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/ui/components/card";
import { Input } from "@/ui/components/input";
import { FormField } from "@/ui/patterns/form-field";
import { FormAlert } from "@/ui/patterns/form-feedback";
import { EmptyState, ErrorState, LoadingState } from "@/ui/patterns/state-message";
import { formatDay } from "@/ui/patterns/workouts/workout-query";
import { ApiError, apiRequest } from "@/shared/http/api-client";
import type { MeasurementView } from "@/shared/contracts/evolution";

type Mode = { kind: "student" } | { kind: "trainer"; studentId: string };

type FieldKey = Exclude<keyof MeasurementView, "id" | "recordedOn">;

const bodyFields: Array<{ key: FieldKey; label: string; unit: string }> = [
  { key: "weightKg", label: "Peso", unit: "kg" },
  { key: "heightCm", label: "Altura", unit: "cm" },
];

const circumferenceFields: Array<{ key: FieldKey; label: string; unit: string }> = [
  { key: "chestCm", label: "Peitoral", unit: "cm" },
  { key: "waistCm", label: "Cintura", unit: "cm" },
  { key: "hipCm", label: "Quadril", unit: "cm" },
  { key: "armCm", label: "Braço", unit: "cm" },
  { key: "thighCm", label: "Coxa", unit: "cm" },
];

const fieldLabels = [...bodyFields, ...circumferenceFields];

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

/** Primeiro e último valor registrados de um campo (lista vem do mais recente para o mais antigo). */
function trendOf(measurements: MeasurementView[], key: FieldKey) {
  const known = measurements.filter((m) => m[key] !== null);
  if (known.length === 0) return null;
  const latest = known[0]!;
  const first = known.at(-1)!;
  const delta =
    known.length > 1 ? Math.round((Number(latest[key]) - Number(first[key])) * 10) / 10 : null;
  return { latest: Number(latest[key]), latestDate: latest.recordedOn, delta, count: known.length };
}

/**
 * Evolução do aluno e do personal (com vínculo ativo). Mostra indicadores do
 * último registro, gráficos com dados reais e histórico. O aluno registra medidas.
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
          description={
            mode.kind === "student"
              ? "Registre seu peso e suas medidas acima para ver a evolução."
              : "Os gráficos aparecem quando o aluno registrar medidas."
          }
        />
      ) : (
        <>
          <Indicators measurements={query.data.measurements} />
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

function Indicators({ measurements }: { measurements: MeasurementView[] }) {
  const cards = [
    { key: "weightKg" as const, label: "Peso atual", unit: "kg" },
    { key: "waistCm" as const, label: "Cintura", unit: "cm" },
    { key: "chestCm" as const, label: "Peitoral", unit: "cm" },
  ];
  const last = measurements[0]!.recordedOn;
  return (
    <section aria-label="Indicadores" className="grid gap-4 sm:grid-cols-3">
      {cards.map((card) => {
        const trend = trendOf(measurements, card.key);
        const Trend =
          trend?.delta === null || trend?.delta === undefined
            ? Minus
            : trend.delta <= 0
              ? TrendingDown
              : TrendingUp;
        return (
          <Card key={card.key}>
            <CardContent className="flex flex-col gap-3 p-5">
              <span className="text-[11px] font-semibold tracking-widest text-muted-foreground uppercase">
                {card.label}
              </span>
              {trend ? (
                <>
                  <p className="text-3xl font-semibold tabular-nums">
                    {trend.latest}
                    <span className="ml-1 text-base font-normal text-muted-foreground">
                      {card.unit}
                    </span>
                  </p>
                  <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Trend aria-hidden className="size-3.5" />
                    {trend.delta === null
                      ? "Primeiro registro"
                      : `${trend.delta > 0 ? "+" : ""}${trend.delta} ${card.unit} desde o primeiro registro`}
                  </p>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">Sem registros</p>
              )}
            </CardContent>
          </Card>
        );
      })}
      <span className="sr-only">Último registro em {formatDay(last)}</span>
    </section>
  );
}

function WeightChart({ measurements }: { measurements: MeasurementView[] }) {
  const data = [...measurements]
    .reverse()
    .filter((m) => m.weightKg !== null)
    .map((m) => ({ date: formatDay(m.recordedOn), weight: m.weightKg }));

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Peso ao longo do tempo</CardTitle>
      </CardHeader>
      <CardContent>
        {data.length < 2 ? (
          <p className="text-sm text-muted-foreground">
            Registre pelo menos duas medidas de peso para ver o gráfico.
          </p>
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="weight-fill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#D71920" stopOpacity={0.45} />
                    <stop offset="100%" stopColor="#D71920" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 6"
                  stroke="rgba(255,255,255,0.08)"
                  vertical={false}
                />
                <XAxis
                  dataKey="date"
                  tick={{ fill: "#8a8a8a", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  domain={["auto", "auto"]}
                  tick={{ fill: "#8a8a8a", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    background: "#101010",
                    border: "1px solid rgba(255,255,255,0.12)",
                    borderRadius: 8,
                  }}
                  labelStyle={{ color: "#ffffff" }}
                  formatter={(value) => [`${value} kg`, "Peso"]}
                />
                <Area
                  type="monotone"
                  dataKey="weight"
                  stroke="#D71920"
                  strokeWidth={2}
                  fill="url(#weight-fill)"
                  dot={{ r: 3, fill: "#D71920", stroke: "#151515", strokeWidth: 2 }}
                  activeDot={{ r: 5 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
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
        <CardTitle className="text-base">Histórico de medidas</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <FormAlert message={error} />
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="bg-white/[0.03] text-left text-[11px] tracking-widest text-muted-foreground uppercase">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Data
                </th>
                {fieldLabels.map((field) => (
                  <th key={field.key} scope="col" className="px-4 py-3 font-semibold">
                    {field.label}
                  </th>
                ))}
                {canDelete ? (
                  <th scope="col" className="px-4 py-3">
                    <span className="sr-only">Ações</span>
                  </th>
                ) : null}
              </tr>
            </thead>
            <tbody>
              {measurements.map((m, index) => (
                <tr key={m.id} className="border-t transition-colors hover:bg-white/[0.03]">
                  <td className="px-4 py-3 font-medium">
                    {formatDay(m.recordedOn)}
                    {index === 0 ? (
                      <span className="ml-2 rounded-full border border-primary/50 px-2 py-0.5 text-[10px] text-primary">
                        último
                      </span>
                    ) : null}
                  </td>
                  {fieldLabels.map((field) => (
                    <td key={field.key} className="px-4 py-3 tabular-nums text-muted-foreground">
                      {m[field.key] === null ? (
                        "—"
                      ) : (
                        <span className="text-foreground">{`${m[field.key]} ${field.unit}`}</span>
                      )}
                    </td>
                  ))}
                  {canDelete ? (
                    <td className="px-4 py-3 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`Remover medida de ${formatDay(m.recordedOn)}`}
                        onClick={() => remove.mutate(m.id)}
                        disabled={remove.isPending}
                      >
                        <Trash2 aria-hidden /> Remover
                      </Button>
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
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

  const renderField = (field: { key: FieldKey; label: string; unit: string }) => (
    <FormField key={field.key} id={`measure-${field.key}`} label={`${field.label} (${field.unit})`}>
      <Input
        type="number"
        inputMode="decimal"
        step="0.1"
        className="h-11"
        value={values[field.key] ?? ""}
        onChange={(e) => setValues((prev) => ({ ...prev, [field.key]: e.target.value }))}
      />
    </FormField>
  );

  return (
    <Card className="overflow-hidden">
      <CardHeader>
        <CardTitle className="text-base">Registrar medidas</CardTitle>
        <p className="text-sm text-muted-foreground">
          Preencha só o que medir hoje. Campos vazios não são salvos.
        </p>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="space-y-6">
          <FormField id="measure-date" label="Data da medição">
            <Input
              type="date"
              className="h-11 max-w-xs"
              value={recordedOn}
              onChange={(e) => setRecordedOn(e.target.value)}
              required
            />
          </FormField>
          <fieldset className="space-y-3">
            <legend className="mb-3 flex items-center gap-2 text-xs font-semibold tracking-widest text-primary uppercase">
              <Scale aria-hidden className="size-4" /> Corpo
            </legend>
            <div className="grid gap-4 sm:grid-cols-2">{bodyFields.map(renderField)}</div>
          </fieldset>
          <fieldset className="space-y-3">
            <legend className="mb-3 flex items-center gap-2 text-xs font-semibold tracking-widest text-primary uppercase">
              <Ruler aria-hidden className="size-4" /> Circunferências
            </legend>
            <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-5">
              {circumferenceFields.map(renderField)}
            </div>
          </fieldset>
          <div className="flex flex-col gap-3 border-t pt-5 sm:flex-row sm:items-center sm:justify-between">
            <FormAlert message={error} />
            <Button type="submit" size="lg" className="h-11 sm:ml-auto" disabled={save.isPending}>
              {save.isPending ? "Salvando…" : "Registrar medidas"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
