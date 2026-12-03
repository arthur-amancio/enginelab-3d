# EngineLab 3D — feira de ciências · 04/12/2026

Laboratório local em português brasileiro: exploração de peças, desmontagem, quatro tempos em câmera lenta e condução com câmbio manual. Esta PR em rascunho apresenta **I4 Atlas original + V12 detalhado HRL**, com bancos de áudio gerados no Engine Simulator. Não substitui os backups estáveis.

## Windows: executar o ZIP da feira sem internet

1. Tenha **Node.js 22 ou superior** já instalado e Chrome ou Edge com WebGL. A instalação inicial do Node requer ser feita antes da feira.
2. Baixe e extraia **todo o ZIP**, por exemplo em `C:\Feira de Ciencias\EngineLab 3D`. Não rode dentro do arquivo compactado.
3. Dê dois cliques em **`Iniciar-EngineLab.bat`**. Deixe a janela do terminal aberta. Acesse **http://localhost:3000** no navegador.
4. Clique em **Ativar som**, ajuste o volume do Windows e do aplicativo. Comece com volume moderado.
5. Para encerrar, feche a aba e pressione `Ctrl+C` no terminal.

O ZIP traz `dist/` com Three.js, modelo, montagem V12 compilada, sons, documentação e licenças. **Não execute `npm install`, `npm ci` ou Vite no ZIP.** Não precisa de `node_modules`, banco, conta, backend ou acesso externo; o servidor estático usa apenas a biblioteca nativa do Node e escuta em `127.0.0.1`. Não abra `dist/index.html` por `file://`: modelos/Web Audio precisam de localhost. Se a porta 3000 estiver ocupada, feche a instância anterior ou use outro terminal: `set PORT=3001` e execute o BAT nesse terminal.

## Controles

| Ação | Teclado / interface |
|---|---|
| Ligar/desligar ignição | `R` / Ignição |
| Motor de partida | Segurar `E` / Partida |
| Acelerar | Segurar `Espaço` / Acelerador / slider |
| Frear | Segurar `B` / Freio / slider |
| Desacoplar embreagem | Segurar `C` / Embreagem / slider |
| Subir / reduzir marcha | `↑` / `↓` com embreagem pressionada |
| Simular / câmera lenta / explorar | `1` / `2` / `3` |
| Raio X | `X` / Raio X |
| Navegar | `Tab`, `Shift+Tab`, `Enter`; `←`/`→` nos sliders |
| Câmera | Arrastar, roda do mouse, Centralizar |

Botões de pedal e partida atuam enquanto pressionados. Sliders mantêm o valor escolhido. Para sair, neutro, ignição ligada, segure partida até pegar, pressione embreagem, engate primeira, acelere e solte a embreagem gradualmente. Há possibilidade de apagar. Na busca, letras digitam; em selects, setas navegam. Diálogos podem ser fechados com `Esc`.

**Trocar de motor:** veículo parado, RPM zero, marcha N e ignição desligada. O seletor fica bloqueado durante uso; Reiniciar bancada restaura as condições. I4 é o padrão. Câmera lenta usa relógio separado e funciona até com motor desligado; painel e som representam sempre a física normal.

## Motores e limites

- **I4 Atlas 2,0 L, 16V:** GLB original, 211 peças, 58 grupos educacionais, identificação, desmontagem e animação originais preservadas.
- **V12 HRL 6,75 L, 60°, 48V:** montagem procedural detalhada reutilizada do projeto MIT HRL, duas bancadas de seis, pistões/bielas/válvulas/comandos animados, exploração em 13 categorias e desmontagem por conjuntos. Não é CAD homologado, modelo do Atlas nem réplica certificada de fabricante. Não contém logotipo de marca.
- V8/I3 esquemáticos ficaram no backup da PR #2; o catálogo atual prioriza dois modelos mais completos.

Som gerado no simulador nativo **ange-yaghi/engine-sim** pelo gerador do **Vangardo**: 15 loops RPM/carga por motor e transientes. Mixer Web Audio local com pitch por RPM, resposta à carga e fades. Não são gravações; o notebook não instala o simulador. A frequência acompanha RPM, mas loops não garantem alinhamento de fase de cada ignição com cada pistão. Turbos e demais sistemas do V12 são representação visual: não se simula pressão de turbo/termodinâmica completa. Curvas de torque e comportamento do veículo são aproximações educacionais.

Veja [fontes, inventário, licenças por componente e limitações](docs/FONTES-DETALHADAS.md), [roteiro de 90 segundos e plano B](docs/DEMO-90-SEGUNDOS.md) e [validação](docs/VALIDACAO.md). Os WAV comparativos em `audio-demonstracao/` têm níveis equivalentes; não houve escuta humana pelo agente. Teste timbre/volume e desempenho no notebook/projetor reais antes da feira.

## Desenvolver a partir do código

```bat
npm ci
npm run dev
npm test
npm run build
npm start
```

TypeScript, JavaScript, Vite, Three.js e Web Audio API, sem frameworks de interface. A física mantém uma única referência de estado, compartilhada entre controles, painel, animação normal e áudio. O único estado separado é o relógio didático.

Testes adicionais: `npm run test:browser` contra dev; `BASE_URL=http://localhost:4173 PRODUCTION=1 npm run test:browser`, `node tests/demo.mjs` e `npm run test:profiles` contra o build servido nessa porta. No PowerShell, defina variáveis com `$env:BASE_URL='http://localhost:4173'`. Testes de navegador exigem Playwright/Chromium **na máquina de desenvolvimento**, nunca no runtime do ZIP. `npm run audio:samples` gera a comparação com OfflineAudioContext. Bancos nativos já versionados em `public/audio/`; fontes e reprodução em `audio-source/README.md`.

## Créditos e licenças

- [Engine Atlas](https://github.com/SampleSize1/Engine-Atlas), SampleSize_1: código MIT; **engine.glb © SampleSize_1 — CC BY 4.0**, modelo original preservado. Dados, tradução, exploração e cinemática adaptados.
- [Engine Sound Simulator](https://github.com/VinZu17/Engine-Sound-Simulator), Muhammad Munji/VinZu17: MIT, física, transmissão e padrão do mixer adaptados; mantém os créditos upstream.
- [HRL V12](https://github.com/hrlpavan/hrl-v12-engine), Pavan Kumar Sadashiv: MIT, geometria detalhada adaptada e cinemática revisada.
- [Engine Simulator](https://github.com/ange-yaghi/engine-sim), Ange Yaghi: MIT, runtime e presets próprios adaptados para os bancos. Piranha e simple-2d-constraint-solver: Ange Yaghi, MIT.
- [Engine Sim Unity Audio](https://github.com/Vangardo/engine-sim-unity-audio), Vangardo e Ange Yaghi: MIT, gerador/captura e construção dos loops.
- Three.js: MIT. Integração, filtros IR próprios e apresentação: EngineLab 3D, MIT.

Textos legais e atribuições em `licenses/`; revisões, alterações e ausência de texturas/gravações externas em `docs/FONTES-DETALHADAS.md`. Créditos também acessíveis na interface. Preserve esses arquivos ao distribuir o ZIP.
