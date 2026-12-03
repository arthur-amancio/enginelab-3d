# Demo de 90 segundos — comparar I4 e V12

Antes: extrair o ZIP, iniciar pelo BAT, abrir localhost e ativar som em volume moderado. Fechar abas/programas pesados. Manter os ZIPs fc8a22f e 1123f20 extraídos em pastas diferentes, sem executá-los simultaneamente na porta 3000.

| Tempo | Ação e fala sugerida |
|---|---|
| 0–15 s | I4 padrão: “Este é o modelo detalhado original do Engine Atlas, com 211 peças.” Entrar em Explorar e selecionar um pistão; usar desmontagem e voltar a Montado. |
| 15–30 s | Simular: R, segurar E até pegar. Acelerar e aliviar: “O som gerado no simulador acompanha o giro e a carga.” |
| 30–40 s | C, ↑, acelerar e soltar a embreagem aos poucos. C + freio, N, R para desligar. Reiniciar bancada se necessário. |
| 40–55 s | Selecionar V12 parado: “Aqui são duas bancadas de seis, 48 válvulas e quatro comandos. É outra montagem detalhada, reutilizada do HRL.” Girar câmera e mostrar separação por conjuntos. |
| 55–75 s | Câmera lenta + raio X: pausar e mover ângulo. Apontar A1–A6 e B1–B6: “Duas voltas do virabrequim, uma dos comandos; doze ignições a cada 720 graus.” |
| 75–90 s | Simular, R + E, breve aceleração e alívio: comparar timbre I4/V12. Desligar: “Áudio gerado com Engine Simulator; não é gravação real. As curvas são educativas.” |

## Plano B

**Sem internet:** nenhuma mudança. A aplicação funciona com os arquivos locais do ZIP e Node 22+ já instalado. Levar uma cópia em pendrive e os dois backups. Não instalar atualizações no dia.

**Sem áudio:** conferir saída do Windows/cabo, mixer do sistema, mute da aba e botão Ativar som. Se não resolver rapidamente, colocar volume em zero e demonstrar animação, RPM, marcha e quatro tempos; explicar que o som está indisponível nesse equipamento. Os WAV em `audio-demonstracao/` podem tocar em player local caso a Web Audio esteja bloqueada. Não prometer que a amostra é gravação.

**V12 lento ou com problema:** voltar ao I4, fechar outras abas e usar o modelo Atlas com raio X/desmontagem. Se necessário, fechar o terminal atual, abrir o ZIP estável fc8a22f pelo BAT e recarregar localhost. PR #2 / ZIP 1123f20 é outro backup funcional, com V12/V8 esquemáticos e áudio anterior, identificados como tal.

**Porta ocupada ou tela congelada:** fechar terminal/aba da instância anterior, iniciar novamente. Nunca apagar arquivos do pacote. Testar primeiro o notebook da feira com o cabo/projetor e alto-falantes reais.
