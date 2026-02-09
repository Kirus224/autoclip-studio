import React, { useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, getApiError } from '../apiClient';
import type { JobType } from '../types';
import { useToast } from '../context/ToastContext';
import { Button } from './ui/Button';
import Modal from './ui/Modal';
import { Select } from './ui/Select';
import { Textarea } from './ui/Textarea';

const jobTypes: JobType[] = ['full_pipeline', 'download', 'detect_moments', 'transcribe', 'generate_clips', 'render', 'score', 'publish'];

const CreateJobModal: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => {
  const { pushToast } = useToast();
  const qc = useQueryClient();
  const [type, setType] = useState<JobType>('full_pipeline');
  const [paramsJson, setParamsJson] = useState<string>('{}');
  const [error, setError] = useState<string>('');

  const typeOptions = useMemo(
    () => jobTypes.map((t) => ({ value: t, label: t })),
    []
  );

  const mutation = useMutation({
    mutationFn: api.jobs.create,
    onSuccess: () => {
      pushToast({ kind: 'success', title: 'Job criado', message: 'O job foi enfileirado com sucesso.' });
      qc.invalidateQueries({ queryKey: ['jobs'] });
      onClose();
    },
    onError: (err) => {
      const apiErr = getApiError(err);
      pushToast({ kind: 'error', title: 'Falha ao criar job', message: apiErr?.message || 'Erro inesperado.' });
    },
  });

  const submit = async () => {
    setError('');
    let params: Record<string, unknown> | undefined = undefined;
    const trimmed = paramsJson.trim();
    if (trimmed && trimmed !== '{}' && trimmed !== 'null') {
      try {
        const parsed = JSON.parse(trimmed);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          params = parsed as Record<string, unknown>;
        } else {
          setError('Params deve ser um objeto JSON.');
          return;
        }
      } catch {
        setError('JSON invalido em params.');
        return;
      }
    }

    await mutation.mutateAsync({ type, params });
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!mutation.isPending) onClose();
      }}
      title="Criar Job"
      size="md"
      footer={
        <div className="flex items-center justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={mutation.isPending}>
            Cancelar
          </Button>
          <Button onClick={submit} disabled={mutation.isPending}>
            {mutation.isPending ? 'Criando...' : 'Criar'}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <Select
          label="Tipo"
          value={type}
          onChange={(e) => setType(e.target.value as JobType)}
          options={typeOptions}
        />

        <Textarea
          label="Params (JSON)"
          value={paramsJson}
          onChange={(e) => setParamsJson(e.target.value)}
          rows={8}
          spellCheck={false}
          className="font-mono text-xs"
          error={error || undefined}
          hint='Ex: {"source_id":"..."} (depende do backend)'
        />

        <div className="text-[11px] text-slate-500 dark:text-slate-400">
          Observacao: `params` e validacao dependem do backend. Este modal apenas envia o JSON para `POST /jobs`.
        </div>
      </div>
    </Modal>
  );
};

export default CreateJobModal;
