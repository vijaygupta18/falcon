import { listEnvironments } from '@/app/actions/environments';
import { EnvironmentsView } from './view';

export default async function EnvironmentsPage() {
  const { envs, globals } = await listEnvironments();
  return (
    <EnvironmentsView
      envs={envs.map((e) => ({
        id: e.id,
        name: e.name,
        isActive: e.isActive,
        vars: (e.vars as Record<string, string>) ?? {},
      }))}
      globalVars={(globals?.vars as Record<string, string>) ?? {}}
    />
  );
}
