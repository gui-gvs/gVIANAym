"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { Dumbbell, Library, Search, Users } from "lucide-react";
import { apiRequest } from "@/shared/http/api-client";
import type { TrainerStudentView } from "@/shared/contracts/relationships";
import type { WorkoutView } from "@/shared/contracts/workouts";
import type { ExerciseView } from "@/shared/contracts/exercises";

type Result = {
  key: string;
  href: string;
  label: string;
  detail: string;
  group: "Alunos" | "Treinos" | "Exercícios";
};

/**
 * Busca global do personal: alunos, treinos e exercícios com vínculo/acesso.
 * Atalhos: "/" ou Ctrl+K põem o foco no campo; Esc fecha o resultado.
 */
export function GlobalSearch() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [term, setTerm] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const q = term.trim().toLowerCase();
  const enabled = q.length >= 2;

  const students = useQuery({
    queryKey: ["trainer", "students"],
    queryFn: () => apiRequest<{ students: TrainerStudentView[] }>("/trainer/students"),
    enabled,
  });
  const workouts = useQuery({
    queryKey: ["workouts", "list", "active"],
    queryFn: () => apiRequest<{ workouts: WorkoutView[] }>("/workouts?status=active"),
    enabled,
  });
  const exercises = useQuery({
    queryKey: ["exercises", "search", q],
    queryFn: () =>
      apiRequest<{ exercises: ExerciseView[] }>(`/exercises?q=${encodeURIComponent(q)}`),
    enabled,
  });

  const results = useMemo<Result[]>(() => {
    if (!enabled) return [];
    const out: Result[] = [];
    for (const s of students.data?.students ?? []) {
      if (s.blocked) continue;
      if (s.studentName.toLowerCase().includes(q) || s.studentUsername.toLowerCase().includes(q)) {
        out.push({
          key: `s-${s.studentId}`,
          href: `/personal/alunos/${s.studentId}`,
          label: s.studentName,
          detail: `@${s.studentUsername}`,
          group: "Alunos",
        });
      }
    }
    for (const w of workouts.data?.workouts ?? []) {
      if (w.name.toLowerCase().includes(q) || (w.description ?? "").toLowerCase().includes(q)) {
        out.push({
          key: `w-${w.id}`,
          href: `/personal/treinos/${w.id}`,
          label: w.name,
          detail: `${w.items.length} exercícios`,
          group: "Treinos",
        });
      }
    }
    for (const e of exercises.data?.exercises ?? []) {
      out.push({
        key: `e-${e.id}`,
        href: `/personal/biblioteca`,
        label: e.name,
        detail: e.muscleGroupLabel,
        group: "Exercícios",
      });
    }
    return out.slice(0, 12);
  }, [enabled, q, students.data, workouts.data, exercises.data]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const typing =
        target?.tagName === "INPUT" || target?.tagName === "TEXTAREA" || target?.isContentEditable;
      if (
        (event.key === "/" && !typing) ||
        (event.key.toLowerCase() === "k" && (event.ctrlKey || event.metaKey))
      ) {
        event.preventDefault();
        inputRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function go(result: Result) {
    setOpen(false);
    setTerm("");
    router.push(result.href);
  }

  const groups = (["Alunos", "Treinos", "Exercícios"] as const).map((group) => ({
    group,
    items: results.filter((r) => r.group === group),
  }));
  const icon = { Alunos: Users, Treinos: Dumbbell, Exercícios: Library } as const;

  return (
    <div className="relative w-full max-w-xl" role="search">
      <Search
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
      />
      <input
        ref={inputRef}
        role="combobox"
        type="text"
        value={term}
        onChange={(event) => {
          setTerm(event.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            setOpen(false);
            inputRef.current?.blur();
          } else if (event.key === "ArrowDown") {
            event.preventDefault();
            setActive((i) => Math.min(i + 1, results.length - 1));
          } else if (event.key === "ArrowUp") {
            event.preventDefault();
            setActive((i) => Math.max(i - 1, 0));
          } else if (event.key === "Enter" && results[active]) {
            event.preventDefault();
            go(results[active]!);
          }
        }}
        aria-label="Buscar aluno, treino ou exercício"
        placeholder="Buscar aluno, treino ou exercício"
        className="h-10 w-full rounded-md border border-white/10 bg-white/[0.04] pr-14 pl-9 text-sm placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        aria-expanded={open && enabled}
        aria-controls="global-search-results"
        autoComplete="off"
      />
      <kbd className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 rounded border border-white/15 px-1.5 text-[10px] text-muted-foreground">
        /
      </kbd>
      {open && enabled ? (
        <div
          id="global-search-results"
          className="absolute top-full right-0 left-0 z-30 mt-2 max-h-96 overflow-y-auto rounded-xl border bg-[#101010] p-2 shadow-2xl shadow-black/60"
        >
          {results.length === 0 ? (
            <p className="p-3 text-sm text-muted-foreground">
              Nenhum resultado para “{term.trim()}”.
            </p>
          ) : (
            groups.map(({ group, items }) =>
              items.length === 0 ? null : (
                <div key={group} className="py-1">
                  <p className="px-3 pt-2 pb-1 text-[10px] font-semibold tracking-widest text-muted-foreground uppercase">
                    {group}
                  </p>
                  <ul>
                    {items.map((r) => {
                      const index = results.indexOf(r);
                      const Icon = icon[group];
                      return (
                        <li key={r.key}>
                          <Link
                            href={r.href}
                            onMouseDown={(event) => {
                              event.preventDefault();
                              go(r);
                            }}
                            onMouseEnter={() => setActive(index)}
                            className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm ${index === active ? "bg-white/10" : ""}`}
                          >
                            <Icon aria-hidden className="size-4 text-primary" />
                            <span className="min-w-0 flex-1 truncate">{r.label}</span>
                            <span className="shrink-0 text-xs text-muted-foreground">
                              {r.detail}
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ),
            )
          )}
        </div>
      ) : null}
    </div>
  );
}
