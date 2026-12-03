# Registro de validação do MVP

Validação inicial em 02/12/2026, no ambiente Cloud Linux, com Node.js 24 e Chromium instalado no sistema. Na validação inicial, os comandos Windows não haviam sido executados. Em 03/12 foi acrescentada a validação específica descrita abaixo. O computador da feira ainda deve passar pela conferência local descrita no README.

## Verificações automatizadas

- `npm test`: nove testes de física, intertravamentos, transmissão, freio, reinício e cinemática. Inclui confirmação criptográfica de que o GLB corresponde byte a byte ao commit-base do Atlas.
- `npm run build`: TypeScript em modo estrito e build Vite de produção. Three.js e MeshoptDecoder são incluídos localmente; não há importação de CDN. O bundle de aproximadamente 752 kB sem gzip causa um aviso informativo de tamanho do Vite, sem impedir o build.
- `npm run test:browser`: testes Playwright em Chromium headless com WebGL via SwiftShader. A suíte bloqueia qualquer requisição a outros hosts, verifica respostas HTTP e erros JavaScript e captura telas em 390, 768 e 1440 pixels.
- `PRODUCTION=1 BASE_URL=http://localhost:4173 npm run test:browser`: a mesma jornada contra `dist` servido pelo servidor estático nativo do Node. A instrumentação de desenvolvimento não existe no bundle de produção. As asserções internas de estado e amplitude de áudio são aplicadas à execução de desenvolvimento; em produção são verificados os controles e indicadores visíveis.

## Jornada no navegador

1. Carregar o GLB comprimido com MeshoptDecoder local e encontrar todas as 211 peças.
2. Ligar a ignição e manter o motor de partida pelo teclado até entrar em funcionamento.
3. Confirmar AudioContext ativo e sinal não nulo do sintetizador no modo de desenvolvimento.
4. Acelerar por ponteiro e liberar o botão fora da sua área, sem manter o pedal preso.
5. Recusar troca de marcha sem embreagem; engatar primeira com embreagem; arrancar soltando o pedal progressivamente.
6. Frear até velocidade zero com a embreagem pressionada.
7. Abrir câmera lenta, pausar e posicionar o virabrequim em 470°. Confirmar que o relógio físico continua mudando enquanto a fase didática permanece parada, e que pistão/virabrequim usam a fase exibida.
8. Buscar “virabrequim”, selecionar, ler a explicação traduzida e desmontar completamente usando os deslocamentos originais.
9. Filtrar o sistema de arrefecimento, reiniciar, liberar entradas ao perder foco e abrir guia/créditos.
10. Percorrer os três modos nas três larguras, sem transbordamento horizontal.

## Correções encontradas durante a integração

- O GLB original exige MeshoptDecoder: o loader agora recebe o decoder distribuído dentro do pacote Three.js.
- Removida duplicação da marcha e da embreagem: `Drivetrain` compartilha o estado de `Engine`, e reiniciar não troca sua referência.
- Substituído o bloqueio artificial de rotação do acoplamento original por torque limitado da embreagem e escorregamento; governador de marcha lenta não impede apagamento sob carga.
- Corrigido freio em repouso e dissipação da rotação após desligar.
- Transparência muda com atualização do material, para o raio X funcionar após a cena já ter sido renderizada.
- Câmera ajusta distância às dimensões do conjunto montado/desmontado e à proporção da tela.
- Testes aguardam atualização de quadro/estado, em vez de assumir que uma interação já foi processada pela física no instante seguinte.

## Limites da evidência

SwiftShader verifica renderização funcional, mas não mede desempenho da GPU da feira. A suíte verifica que há sinal de áudio e que ele recebe RPM/carga; a qualidade sonora exige escuta humana no sistema de som final. Não foram testados Safari, Firefox, dispositivos móveis físicos nem o iniciador em Windows. O bloqueio de rede externa demonstra independência de serviços remotos durante as jornadas; Node.js e os arquivos já devem estar instalados/copiados no computador de destino.


## Validação adicional de 03/12 — Windows e projetor

Base conferida antes de editar: PR #1 aberta, branch `feat/mvp-enginelab` limpa e sincronizada em `c6ba3294ab5cbfa10d9edfda30341e7e289c49c1`. Build, modelo, modos e licenças já prontos foram preservados. Não houve refatoração de física nem do sintetizador.

Problemas reproduzidos: `R` era ignorado quando o foco permanecia no slider de volume; os pedais estavam fora da área inicial tanto em 1366×768 quanto em 1920×1080. As correções limitam-se ao tratamento de foco/teclas e ao ajuste de altura para projetores. A busca conserva a digitação; Tab, Enter/Espaço em botões e setas de sliders/seletores continuam utilizáveis.

O job **Windows 22 — ZIP offline e projetor**, em `windows-latest`, depende do build Linux e usa Node.js 22. `actions/download-artifact` baixa e extrai o ZIP `EngineLab-3D-offline` em `EngineLab Demo com espacos`, fora da árvore do repositório. `scripts/validate-windows.ps1` confere `COMMIT.txt`, hash do modelo, ausência de `package.json`/`node_modules`, executa o `.bat` real e espera HTTP 200 em localhost. A instalação de Playwright ocorre somente na pasta das ferramentas de teste; o processo iniciado pelo `.bat` recebe comandos npm/npx/yarn/pnpm bloqueados.

`tests/demo.mjs` testa o bundle de produção entregue, sem `window.__lab` nem instrumentação incorporada ao produto. Bloqueia e registra qualquer tentativa de acesso a outra origem. Confere exploração/desmontagem, ignição/partida, aceleração, freio, embreagem, marcha, desligamento, os quatro tempos, atalhos após foco em controles, navegação nativa e todos os controles essenciais nos dois projetores. Verifica também se indicadores cabem dentro de seus painéis, para não aceitar somente ausência de rolagem horizontal.

Áudio: o teste observa AudioContext, sinal de saída real e frequência do primeiro oscilador em marcha lenta, aceleração, retorno à marcha lenta e câmera lenta visual pausada. Para o I4, a frequência esperada de combustão é `RPM / 30` Hz; a comparação admite 12% pela suavização e atualização da telemetria durante transientes. Após desligar, verifica RPM zero e saída abaixo de 0,00001. Isso **não** verifica qualidade sonora por escuta nem sincronismo amostra a amostra com a fase do virabrequim.

A evidência exata de cada execução está no artefato **validacao-windows-offline**: `report.json` (plataforma, Node, commit, verificações, medições de áudio, chamadas externas e erros), `launcher-validation.json`, logs do iniciador e capturas em 1366×768/1920×1080. O resultado só deve ser considerado aprovado quando esse job estiver verde. O ZIP tem `COMMIT.txt`, correspondente ao SHA testado.

Ainda requer conferência física: GPU e fluidez do notebook, áudio HDMI/alto-falantes, volume, ruído/clipping, latência percebida, enquadramento real/zoom do projetor, energia e ensaio de arrancada. Roteiro e plano B em `DEMO-90-SEGUNDOS.md`.
