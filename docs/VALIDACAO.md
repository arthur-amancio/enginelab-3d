# Validação desta revisão detalhada

A base foi conferida antes de editar: `1123f20900d67a957a6f7b654427fbea77739aab`, PR #2. Nova branch `feat/detailed-engines-audio`, destinada a PR separada em rascunho contra `feat/engine-profiles-expansion`. Main, PR #1, PR #2 e artefatos antigos não foram alterados. Sem merge/deploy/force push.

## Testes e evidências

- `npm test`: **22 testes**. Física de ambos os perfis (partida, lenta, limite, acoplamento, marchas, freio e desligamento), estado compartilhado, trocas seguras, hash do GLB, cinemática Atlas. V12 detalhado: 12 pistões, 48 válvulas, quatro comandos, bielas de comprimento constante, moentes compartilhados, desmontagem e geometria correspondente. Bancos: PCM íntegro, nível limitado, costuras, diferença por carga, componentes espectrais de ignição e pesos normalizados. Regressões do PulseDSP anterior continuam como evidência do comparador, não do áudio atual.
- `npm run build`: TypeScript estrito e Vite. Aviso de tamanho do bundle é informativo. Bibliotecas, modelo e sons incluídos localmente; sem CDN.
- `tests/browser.mjs`: dez jornadas em desenvolvimento e dez em produção, preservando o I4, desmontagem, teclado após uso dos controles, física e câmera lenta independente. Três larguras responsivas adicionais.
- `tests/demo.mjs`: dez verificações da demo em produção, pedais, partida, marchas, foco, silêncio, exploração e projetor.
- `tests/profiles-browser.mjs`: dez verificações dos dois motores (cinco por motor), seletores, bloqueios, retomada em segunda, desmontagem e os quatro tempos. Capturas dos três modos em **1366×768 e 1920×1080**, com asserções de limites dos elementos e painéis.

Rede: as jornadas interceptam todas as requisições e abortam/registam qualquer origem que não seja localhost. As suítes demo/perfis também bloqueiam resolução de nomes externos via flag do Chromium. Não é apenas inspeção dos imports: os fluxos da aplicação são exercitados, incluindo carregamento dos bancos. Links de créditos só abrem mediante ação explícita do usuário; não são dependências de funcionamento.

Áudio: instrumentação nativa de `AudioBufferSourceNode`, `GainNode`, WAV decodificado e `AnalyserNode` somente nos testes. Confere pitch efetivamente aplicado às fontes versus RPM visível em lenta, aceleração e retomada, ganho/amplitude e silêncio ao desligar/trocar. DFT dos WAV verifica energia nos harmônicos esperados de ignição. Isso não é escuta, medição de latência percebida ou garantia de fase exata de cada combustão. Não houve escuta humana pelo agente.

## Windows e o ZIP real

O workflow `verify.yml` constrói o pacote **EngineLab-3D-detalhado-offline** a partir do SHA do head, informado em `COMMIT.txt`. O job Windows depende desse artefato, baixa e extrai o ZIP em `$RUNNER_TEMP/EngineLab Demo com espacos`. Usa **Windows real / Node.js 22**, chama o **Iniciar-EngineLab.bat** extraído e acessa localhost. Não executa npm/install na pasta da apresentação: ela não tem `package.json` nem `node_modules`; npm/npx/yarn/pnpm são bloqueados no PATH do processo do BAT. Playwright é instalado separadamente na pasta de ferramentas da CI.

Roda as jornadas demo e perfis contra essa instância. Confere COMMIT, hash do Atlas, arquivos, ausência de instalação e amostra WAV V12. O resultado aprovado é o job Windows verde para o SHA entregue; não inferir aprovação de uma execução anterior. Evidência no artefato **validacao-windows-detalhado**: `launcher-validation.json`, `report.json`, `profiles/report.json`, logs e capturas. `listeningTest=false` em todos os relatórios.

## Correções desta revisão

- Capacidade do governador escalada pela cilindrada: com a curva nova, V12 ficava abaixo da lenta de 750 RPM em neutro. Mantém possibilidade de apagar sob carga.
- Troca de perfil cancela nós/ganhos anteriores com fade e invalida carregamentos assíncronos antigos; nenhuma combustão residual após RPM zero/reset.
- Mesclas de geometrias só ocorrem entre atributos compatíveis, sem erros de Three.js no console. Articulações e conjuntos permanecem separados.
- No raio X, válvulas e comandos móveis permanecem opacos; pico de levantamento alinhado aos ressaltos do modelo de origem. Polias seguem o grupo, razão e direção do upstream. Regressões verificam esses pontos.
- V12 tem numeração correta A1–A6/B1–B6; seis moentes no referencial corrigido para o PMS de cada cilindro. Modelo original I4 e atalhos preservados.

## Conferir no notebook da feira

Escutar WAVs antes/depois e escolher volume/timbre com as caixas reais; conferir latência de aceleração/troca, estalos, saída HDMI e mute da aba. Testar fluidez/GPU, zoom de navegador 100%, overscan/enquadramento do projetor, duas resoluções, alimentação e ensaiar partida/arrancada. SwiftShader/CI não substitui essa conferência física.

Backups intactos: PR #1 `fc8a22f` (I4 estável) e PR #2 `1123f20` (perfis esquemáticos anteriores). Roteiro e plano B em `DEMO-90-SEGUNDOS.md`.
