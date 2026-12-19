-- A modalidade online compartilha o campo de turno dos alunos presenciais.
ALTER TABLE public.students
  DROP CONSTRAINT students_shift_check,
  ADD CONSTRAINT students_shift_check CHECK (shift IN ('manha', 'tarde', 'noite', 'online'));
