# escala-de-turno-pwa

Progressive Web App (PWA) para consulta rápida de escala de turno **4x6 (12 horas)** dos grupos **A, B, C, D e E**.

## Como funciona a escala

Cada grupo segue um ciclo contínuo de 10 dias:

`7, 7, 19, 19, F, F, F, F, F, F`

- **7**: turno diurno (07h–19h)
- **19**: turno noturno (19h–07h)
- **F**: folga

O cálculo usa uma data-âncora fixa (`01/01/2026`) com aritmética modular em UTC (`escala.js`), dispensando atualizações anuais manuais e lidando automaticamente com anos bissextos e fuso/horário de verão.

## Recursos

- **Visão Lista e Calendário Mensal**: alterne entre comparar os 5 grupos lado a lado ou visualizar o mês completo com cores por turno e contagem mensal
- **Anotações pessoais por dia**: toque em qualquer dia para registrar *Troca*, *Férias*, *Abono*, *Extra* ou *Nota* livre (salvo localmente no dispositivo)
- **Ir para qualquer data**: seletor de data no topo para consultar dias passados ou futuros instantaneamente
- **Feriados nacionais 100% offline**: destaque automático de feriados fixos e móveis brasileiros (Carnaval, Sexta-Feira Santa, Páscoa, Corpus Christi, Consciência Negra e demais feriados nacionais)
- **Resumo do plantão atual**: card recolhível mostrando quem está no turno agora, quem entra na próxima troca e o ponto do ciclo do grupo selecionado
- **Tema claro / escuro**: segue a preferência do sistema por padrão, com alternância manual persistida
- **Offline-first via Service Worker** (*network-first* com fallback em cache)

## Executar localmente

Qualquer servidor HTTP estático pode servir o projeto (necessário para módulos ES e Service Worker):

```bash
python3 -m http.server 8080
```

Depois acesse `http://localhost:8080`.

## Testes unitários

Requer Node.js (v18+):

```bash
npm test
```
