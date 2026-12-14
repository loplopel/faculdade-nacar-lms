-- =====================================================
-- FACULDADE NACAR LMS — Curso: NZI Fastback (capacete escamoteável)
-- Cria o curso, 6 aulas em texto e a prova (10 perguntas).
--
-- Rode no SQL Editor do Supabase. Se o curso já existir (slug
-- "nzi-fastback"), o script não faz nada.
--
-- Depois de rodar:
--  1) Administração > Cursos > NZI Fastback > Gerenciar aulas:
--     adicione fotos/vídeo do produto, se quiser.
--  2) Matrículas ou Trilhas: libere o curso para as equipes.
--
-- Fontes das especificações: fichas técnicas de lojistas europeus do
-- NZI Fastback Duo (dez/2026). Confira com a ficha da NZI/distribuidor
-- no Brasil antes de liberar (homologação, peso e tamanhos).
-- =====================================================

do $$
declare
  v_course uuid;
  v_exam uuid;
  v_q uuid;
  v_cat uuid;
  q record;
begin
  if exists (select 1 from public.courses where slug = 'nzi-fastback') then
    raise notice 'Curso nzi-fastback já existe. Nada foi alterado.';
    return;
  end if;

  select id into v_cat from public.course_categories where name = 'Produtos' limit 1;

  insert into public.courses (title, slug, description, category_id, status, is_required, minimum_score, certificate_enabled)
  values (
    'NZI Fastback — Capacete Escamoteável',
    'nzi-fastback',
    'Conheça o NZI Fastback: homologação P/J, segurança, conforto, tamanhos e como apresentar o produto ao cliente na loja.',
    v_cat, 'published', true, 80, true
  )
  returning id into v_course;

  -- ---------------------------------------------------
  -- AULAS
  -- ---------------------------------------------------
  insert into public.lessons (course_id, title, description, content_type, text_content, duration_minutes, order_index, is_required) values
  (v_course, 'Conhecendo o NZI Fastback', 'O que é o produto e para quem ele é indicado.', 'text', $t$
O NZI Fastback é um capacete ESCAMOTEÁVEL (também chamado de articulado, modular ou "robocop"). A queixeira sobe e o capacete passa de fechado (integral) para aberto (jet) com uma mão só.

PARA QUEM É
• Quem usa a moto no dia a dia na cidade e para em semáforos, postos e entregas.
• Quem viaja e quer conforto em paradas sem tirar o capacete.
• Quem usa óculos de grau.
• Quem quer um capacete leve e versátil, com ótimo custo-benefício.

AS 3 IDEIAS QUE O CLIENTE PRECISA LEVAR
1. É homologado P/J: pode rodar fechado OU aberto, com segurança nas duas posições.
2. Tem óculos solar interno: não precisa trocar de viseira quando o sol muda.
3. É leve e confortável: forro removível, ventilação e canal para óculos.

VERSÕES
O modelo aparece como "Fastback Duo" e tem versões lisas (Solid — preto fosco, branco, cinza) e grafismos (ex.: Shadow, Summum). Confira no estoque da loja quais cores e tamanhos estão disponíveis.
$t$, 8, 1, true),

  (v_course, 'Segurança e homologação', 'Normas, casco, EPS e o que significa P/J.', 'text', $t$
HOMOLOGAÇÃO
• O Fastback Duo é homologado pela norma europeia ECE/ONU R22.06, a versão mais recente e exigente da norma de capacetes. (Algumas listagens antigas citam R22.05: confira a etiqueta do produto.)
• No Brasil, todo capacete vendido para uso em via pública precisa do selo do INMETRO. Mostre ao cliente a etiqueta do selo no produto.

O QUE É "P/J"
• P = Protetivo: aprovado para uso com a queixeira FECHADA (como integral).
• J = Jet: aprovado para uso com a queixeira ABERTA (como capacete aberto).
• Capacete escamoteável SEM homologação P/J só pode ser usado fechado. Este é um diferencial importante do Fastback.

CONSTRUÇÃO
• Casco em resina termoplástica: leve e resistente.
• Interior em EPS (isopor de alta densidade): é a camada que absorve o impacto.
• Duas medidas de casco externo: casco menor para os tamanhos XS a M e casco maior para L a XXL. Isso deixa o capacete mais proporcional e mais leve nos tamanhos menores.
• Elementos refletivos: ajudam o motociclista a ser visto à noite.
• Queixeira com giro de 180°: ao abrir, ela vai até a parte de trás do capacete, reduzindo a resistência ao vento.

REGRA DE OURO
Rodar com a queixeira aberta só com ela TRAVADA na posição aberta. Nunca rodar com a queixeira "solta" no meio do caminho.
$t$, 10, 2, true),

  (v_course, 'Viseira, óculos solar e conforto', 'Os itens que o cliente sente no uso.', 'text', $t$
VISEIRA
• Viseira principal homologada, com boa qualidade óptica e tratamento antirrisco.
• Tem trava (lock), que evita abrir sozinha com o vento.
• É preparada para receber a película antiembaçante Pinlock, que é VENDIDA À PARTE. Ótima oportunidade de venda adicional para quem roda no frio, na chuva ou de madrugada.

ÓCULOS SOLAR INTERNO
• Viseira solar integrada e homologada: sobe e desce por um botão, sem ferramenta.
• Use para mostrar a praticidade: "de dia, baixa o solar; no túnel ou à noite, sobe".

CONFORTO
• Fechamento micrométrico: ajuste rápido e preciso, fácil até com luva.
• Forro interno removível e lavável.
• Canal para óculos de grau: a haste dos óculos encaixa sem apertar.
• Ventilação canalizada: entradas de ar que circulam por dentro do casco.
• Peso aproximado de 1,55 a 1,6 kg (varia com o tamanho e a fonte consultada).
• Acompanha bolsa de proteção.

ATENÇÃO
As fichas consultadas não citam preparação para intercomunicador. Não prometa compatibilidade com intercomunicador sem confirmar com o fornecedor.
$t$, 10, 3, true),

  (v_course, 'Tamanhos e como medir', 'Como escolher o tamanho certo e testar no cliente.', 'text', $t$
TABELA DE TAMANHOS (circunferência da cabeça)
• XS: 53–54 cm
• S: 55–56 cm
• M: 57–58 cm
• L: 59–60 cm
• XL: 61–62 cm
• XXL: 63–64 cm
(Confirme a tabela na etiqueta/caixa do produto.)

COMO MEDIR
1. Passe a fita métrica na parte mais larga da cabeça: cerca de 2 cm acima das sobrancelhas, passando por cima das orelhas e pela parte de trás.
2. Se a medida ficar entre dois tamanhos, prove os dois.

TESTE DE AJUSTE NA LOJA
1. Com o capacete na cabeça e a jugular fechada, ele deve ficar firme, sem pontos de pressão fortes.
2. Peça para o cliente mexer a cabeça: o capacete não pode girar sozinho.
3. Segure o capacete e tente girá-lo: a pele do rosto deve acompanhar o movimento.
4. Deixe o cliente com o capacete por 2 a 3 minutos. Dor na testa = provavelmente pequeno.
5. Mostre como abrir e fechar a queixeira e como travar na posição aberta.

DICA
Capacete novo fica um pouco mais justo no começo, e o forro acomoda com o uso. Mas ele NUNCA deve ficar folgado: capacete folgado protege menos.
$t$, 8, 4, true),

  (v_course, 'Como apresentar e vender', 'Roteiro de atendimento, objeções e venda adicional.', 'text', $t$
ROTEIRO DE ATENDIMENTO
1. Pergunte o uso: cidade, viagem, trabalho com a moto, usa óculos?
2. Apresente o Fastback como a solução "dois em um": integral para viajar, aberto para o dia a dia.
3. Demonstre com o capacete na mão: abra a queixeira, mostre a trava, baixe o óculos solar.
4. Coloque no cliente (veja a aula de tamanhos).
5. Feche com a venda adicional: Pinlock, produto de limpeza, luvas.

ARGUMENTOS
• "Ele é homologado P/J: o senhor pode rodar aberto com segurança, o que nem todo escamoteável permite."
• "Tem óculos solar interno, então não precisa de viseira fumê."
• "O forro sai para lavar, e tem canal para óculos de grau."
• "É leve para um escamoteável, cansa menos o pescoço."

OBJEÇÕES COMUNS
• "Escamoteável é menos seguro que fechado." → Ele é homologado como fechado (P). Usado fechado, cumpre a norma de capacete integral.
• "Embaça a viseira." → A viseira é preparada para Pinlock, que resolve o embaçamento.
• "É caro." → Compare: são dois capacetes em um, com óculos solar já incluso.

VENDA ADICIONAL
Pinlock • kit de limpeza de viseira • balaclava • luvas • capa de chuva.
$t$, 10, 5, true),

  (v_course, 'Cuidados, troca e pós-venda', 'O que orientar o cliente depois da compra.', 'text', $t$
LIMPEZA
• Viseira: água morna, sabão neutro e pano de microfibra. Nunca usar álcool, solvente ou produto abrasivo (estraga o antirrisco).
• Forro: retirar e lavar à mão com sabão neutro; secar à sombra.
• Casco: pano úmido. Evitar adesivos e tintas que contenham solvente.

QUANDO TROCAR O CAPACETE
• Depois de QUALQUER queda ou impacto forte, mesmo sem dano aparente: o EPS interno pode estar comprometido.
• Se o EPS estiver amassado, o forro solto ou a jugular com defeito.

ARMAZENAMENTO
• Guardar na bolsa que acompanha o produto, longe do sol direto e do calor.
• Não pendurar o capacete no retrovisor (deforma o forro e pode cair).

GARANTIA
• Oriente o cliente a guardar a nota fiscal.
• Para prazo e regras de garantia, siga a política da NZI e da loja; em caso de dúvida, fale com o gestor.
$t$, 6, 6, true);

  -- ---------------------------------------------------
  -- PROVA
  -- ---------------------------------------------------
  insert into public.exams (course_id, title, description, minimum_score, max_attempts, is_active)
  values (v_course, 'Prova — NZI Fastback', 'Responda às 10 perguntas. Nota mínima: 80%.', 80, 3, true)
  returning id into v_exam;

  for q in
    select * from (values
      (1, 'Que tipo de capacete é o NZI Fastback?',
        'Escamoteável (articulado/modular)', 'Integral fechado sem abertura', 'Off-road (motocross)', 'Aberto sem queixeira', 1),
      (2, 'O que significa a homologação P/J do Fastback?',
        'Que ele só pode ser usado fechado', 'Que é aprovado para uso fechado (P) e aberto (J)', 'Que é para uso profissional e jurídico', 'Que é preparado para intercomunicador', 2),
      (3, 'Qual norma europeia de capacetes aparece na ficha atual do Fastback Duo?',
        'ECE R22.06', 'DOT FMVSS 218', 'NBR 7471 somente', 'Snell M2020', 1),
      (4, 'Qual é a camada do capacete que absorve o impacto?',
        'O forro de tecido', 'A viseira', 'A pintura do casco', 'O EPS interno', 4),
      (5, 'Sobre o Pinlock no Fastback, o correto é:',
        'Já vem instalado de fábrica', 'A viseira é preparada para Pinlock, que é vendido à parte', 'O capacete não aceita Pinlock', 'Pinlock é o nome do fecho da jugular', 2),
      (6, 'Como rodar com a queixeira aberta com segurança?',
        'Com a queixeira travada na posição aberta', 'Com a queixeira na metade do curso', 'Segurando a queixeira com a mão', 'Nunca é permitido rodar aberto', 1),
      (7, 'Qual é o tipo de fechamento (jugular) do Fastback?',
        'Duplo D (Double-D)', 'Micrométrico', 'Velcro', 'Fivela de mochila', 2),
      (8, 'Um cliente mede 57 cm de circunferência de cabeça. Qual tamanho você leva para ele provar primeiro?',
        'L', 'XL', 'S', 'M', 4),
      (9, 'Depois de uma queda forte, sem dano aparente no casco, o que orientar?',
        'Pode continuar usando normalmente', 'Basta trocar a viseira', 'Trocar o capacete, pois o EPS pode estar comprometido', 'Lavar o forro e seguir usando', 3),
      (10, 'O cliente perguntou se o Fastback vem preparado para intercomunicador. O que fazer?',
        'Dizer que sim, todos vêm', 'Dizer que não aceita nenhum modelo', 'Não prometer: confirmar com o fornecedor antes de responder', 'Vender um intercomunicador qualquer', 3)
    ) as t(n, question, o1, o2, o3, o4, correct)
  loop
    insert into public.questions (exam_id, question_text, question_type, points, order_index)
    values (v_exam, q.question, 'multiple_choice', 1, q.n)
    returning id into v_q;

    insert into public.question_options (question_id, option_text, is_correct, order_index) values
      (v_q, q.o1, q.correct = 1, 1),
      (v_q, q.o2, q.correct = 2, 2),
      (v_q, q.o3, q.correct = 3, 3),
      (v_q, q.o4, q.correct = 4, 4);
  end loop;

  raise notice 'Curso NZI Fastback criado: 6 aulas e prova com 10 perguntas.';
end $$;

select c.title, (select count(*) from public.lessons l where l.course_id = c.id) as aulas,
       (select count(*) from public.questions q join public.exams e on e.id = q.exam_id where e.course_id = c.id) as perguntas
from public.courses c where c.slug = 'nzi-fastback';
