-- Cria o banco dedicado aos testes de integração (ver TEST_DATABASE_URL em .env.example).
-- Executado apenas na primeira inicialização do volume. Os testes truncam tabelas,
-- por isso o banco de testes nunca é o banco de desenvolvimento.
CREATE DATABASE gvianaym_test;
