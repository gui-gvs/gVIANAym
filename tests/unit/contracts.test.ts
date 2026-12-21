import { describe, expect, it } from "vitest";
import {
  birthDateSchema,
  changePasswordSchema,
  loginSchema,
  profileUpdateSchema,
  signupSchema,
  usernameSchema,
  verificationCodeSchema,
} from "@/shared/contracts/account";
import { readJson } from "@/shared/http/json";

const validSignup = {
  fullName: "Ana Souza",
  birthDate: "1990-05-10",
  cpf: "529.982.247-25",
  email: "  Ana@Example.COM ",
  username: "Ana.Souza",
  password: "senha-forte-123",
};

describe("cadastro", () => {
  it("normaliza e-mail e username e remove máscara do CPF", () => {
    const parsed = signupSchema.parse(validSignup);

    expect(parsed.email).toBe("ana@example.com");
    expect(parsed.username).toBe("ana.souza");
    expect(parsed.cpf).toBe("52998224725");
  });

  it("rejeita CPF inválido com o nome do campo", () => {
    const result = signupSchema.safeParse({ ...validSignup, cpf: "123.456.789-00" });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(["cpf"]);
  });

  it("rejeita senha curta e senha longa demais", () => {
    expect(signupSchema.safeParse({ ...validSignup, password: "curta" }).success).toBe(false);
    expect(signupSchema.safeParse({ ...validSignup, password: "x".repeat(129) }).success).toBe(
      false,
    );
  });

  it("rejeita campos extras (por exemplo, papel de personal informado pelo cliente)", () => {
    const result = signupSchema.safeParse({ ...validSignup, role: "trainer" });
    expect(result.success).toBe(false);
  });

  it("rejeita data de nascimento no futuro e formato inválido", () => {
    expect(birthDateSchema.safeParse("2999-01-01").success).toBe(false);
    expect(birthDateSchema.safeParse("10/05/1990").success).toBe(false);
    expect(birthDateSchema.safeParse("1990-02-30").success).toBe(false);
  });
});

describe("username", () => {
  it("aceita letras, números, ponto e sublinhado entre 3 e 30 caracteres", () => {
    expect(usernameSchema.parse("ana_1.x")).toBe("ana_1.x");
  });

  it("rejeita espaço, acento e tamanho fora da faixa", () => {
    expect(usernameSchema.safeParse("ana souza").success).toBe(false);
    expect(usernameSchema.safeParse("ana-é").success).toBe(false);
    expect(usernameSchema.safeParse("ab").success).toBe(false);
    expect(usernameSchema.safeParse("a".repeat(31)).success).toBe(false);
  });
});

describe("código de verificação", () => {
  it("exige exatamente seis dígitos", () => {
    expect(verificationCodeSchema.safeParse("123456").success).toBe(true);
    expect(verificationCodeSchema.safeParse("12345").success).toBe(false);
    expect(verificationCodeSchema.safeParse("12a456").success).toBe(false);
  });
});

describe("login e senha", () => {
  it("aceita identificador e senha", () => {
    expect(loginSchema.parse({ identifier: " ana ", password: "x" })).toEqual({
      identifier: "ana",
      password: "x",
    });
  });

  it("troca de senha exige senha atual e rejeita campos extras", () => {
    expect(
      changePasswordSchema.safeParse({ currentPassword: "", newPassword: "senha-nova-1" }).success,
    ).toBe(false);
    expect(
      changePasswordSchema.safeParse({
        currentPassword: "a",
        newPassword: "senha-nova-1",
        extra: 1,
      }).success,
    ).toBe(false);
  });
});

describe("atualização de perfil", () => {
  it("não aceita CPF nem data de nascimento", () => {
    expect(profileUpdateSchema.safeParse({ cpf: "52998224725" }).success).toBe(false);
    expect(profileUpdateSchema.safeParse({ birthDate: "1990-01-01" }).success).toBe(false);
  });

  it("não aceita e-mail (a troca passa por verificação própria)", () => {
    expect(profileUpdateSchema.safeParse({ email: "outro@example.com" }).success).toBe(false);
  });

  it("aceita nome e preferências conhecidas e rejeita preferência desconhecida", () => {
    expect(
      profileUpdateSchema.safeParse({ fullName: "Ana", accessibility: { largeText: true } })
        .success,
    ).toBe(true);
    expect(profileUpdateSchema.safeParse({ accessibility: { inventada: true } }).success).toBe(
      false,
    );
  });
});

describe("leitura de JSON", () => {
  it("recusa requisição sem content-type JSON", async () => {
    const request = new Request("http://localhost/x", { method: "POST", body: "{}" });
    await expect(readJson(request)).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });

  it("recusa JSON malformado", async () => {
    const request = new Request("http://localhost/x", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{nao-json",
    });
    await expect(readJson(request)).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });

  it("lê JSON válido", async () => {
    const request = new Request("http://localhost/x", {
      method: "POST",
      headers: { "content-type": "application/json; charset=utf-8" },
      body: JSON.stringify({ a: 1 }),
    });
    await expect(readJson(request)).resolves.toEqual({ a: 1 });
  });
});
