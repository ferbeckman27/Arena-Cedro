import { useState, useEffect, useMemo, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Users,
  Calendar as LucideCalendar,
  ShoppingBag,
  AlertTriangle,
  LogOut,
  CheckCircle,
  XCircle,
  Star,
  MessageSquare,
  Trophy,
  Bell,
  ChevronLeft,
  ChevronRight,
  Crown,
  Plus,
  Search,
  DollarSign,
  Package,
  AlertCircle,
  BellRing,
  Trash2,
  Clock,
  Copy,
  Lock,
  Edit,
  Ban,
  RefreshCcw,
  CheckCircle2,
  CreditCard,
  Banknote,
  Eye,
  EyeOff,
  Circle,
  Printer,
} from "lucide-react";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { getFidelityState } from "@/lib/fidelity";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { usePixPayment, calcularPrecoReserva } from "@/hooks/usePixPayment";
import { PixPaymentSection } from "@/components/booking/PixPaymentSection";
import { enviarConfirmacoesReserva, enviarAvisoFidelidadeCompleta, PIX_CHAVE_EMAIL } from "@/lib/whatsapp";

const Separator = ({ className }: { className?: string }) => <div className={`h-[1px] w-full ${className}`} />;

const AtendenteDashboard = () => {
  const navigate = useNavigate();
  const { toast } = useToast();

  // --- ESTADOS ---
  const [isMaintenance, setIsMaintenance] = useState(false);
  const [mesAtual, setMesAtual] = useState(new Date());
  const [diaSelecionado, setDiaSelecionado] = useState(new Date());
  const [filtroNome, setFiltroNome] = useState("");
  const [duracao, setDuracao] = useState<string>("60");
  const [metodoPgto, setMetodoPgto] = useState<"pix" | "dinheiro" | "antecipado" | "fidelidade">("dinheiro");
  const [tipoReservaAtendente, setTipoReservaAtendente] = useState<"avulsa" | "pacote">("avulsa");
  const [isModalVipAberto, setIsModalVipAberto] = useState(false);
  const [modalNovoAlertaAberto, setModalNovoAlertaAberto] = useState(false);
  const [novoAlertaForm, setNovoAlertaForm] = useState({
    cliente_id: "",
    tipo: "neutra" as "positiva" | "negativa" | "neutra",
    observacao: "",
  });
  const { isCarregandoPix, pixData, gerarPagamentoPix, limparPix } = usePixPayment();
  const [loading, setLoading] = useState(false);
  const [totalComissao, setTotalComissao] = useState(0);
  const [pixChaveEstatica, setPixChaveEstatica] = useState("");
  const [reservaIdAtual, setReservaIdAtual] = useState<number | null>(null);
  const [reservaCriada, setReservaCriada] = useState(false);
  const [isTermosAberto, setIsTermosAberto] = useState(false);
  const [aceitouTermos, setAceitouTermos] = useState(false);
  const [remarcarModal, setRemarcarModal] = useState(false);
  const [remarcarReserva, setRemarcarReserva] = useState<any>(null);
  const [remarcarData, setRemarcarData] = useState("");
  const [editandoVipId, setEditandoVipId] = useState<number | null>(null);
  const [editVipForm, setEditVipForm] = useState({ dia: "", horario: "", metodoPgto: "" });
  const [funcionarioNome, setFuncionarioNome] = useState("");
  const [funcionarioId, setFuncionarioId] = useState<string | null>(null);
  // Financeiro - liquidação customizada
  const [liquidarValorCustom, setLiquidarValorCustom] = useState("");
  const [liquidarMetodo, setLiquidarMetodo] = useState<"pix" | "pix_email" | "dinheiro" | "fidelidade">("dinheiro");
  const {
    isCarregandoPix: isCarregandoPixFinanceiro,
    pixData: pixDataFinanceiro,
    gerarPagamentoPix: gerarPixFinanceiro,
    limparPix: limparPixFinanceiro,
  } = usePixPayment();
  // Dar Baixa modal
  const [darBaixaReserva, setDarBaixaReserva] = useState<ReservaCompleta | null>(null);
  const [darBaixaAberto, setDarBaixaAberto] = useState(false);
  // Notificação de pagamento recebido
  const [notificacaoPagamento, setNotificacaoPagamento] = useState<{
    show: boolean;
    cliente: string;
    valor: number;
  } | null>(null);

  // Cadastro de novo cliente
  const [mostrarCadastroCliente, setMostrarCadastroCliente] = useState(false);
  const [novoClienteForm, setNovoClienteForm] = useState({ nome: "", sobrenome: "", telefone: "", email: "", senha: "", confirmarSenha: "" });
  const [mostrarSenhaCadastro, setMostrarSenhaCadastro] = useState(false);
  const [clienteSelecionadoId, setClienteSelecionadoId] = useState<number | null>(null);
  const [clienteNomeBusca, setClienteNomeBusca] = useState("");
  const [mostrarSugestoes, setMostrarSugestoes] = useState(false);

  interface Mensalista {
    id?: number;
    nome: string;
    dia: string;
    horario: string;
    metodoPgto: string;
    observacao?: string;
    status_pagamento?: string;
    responsavel?: string;
  }
  interface Produto {
    id: number;
    nome: string;
    tipo: string;
    preco: number;
    preco_venda?: number;
    preco_aluguel?: number;
    estoque: number;
  }
  interface ReservaCompleta {
    id: number;
    data_reserva: string;
    horario_inicio: string;
    horario_fim: string;
    tipo: string;
    valor_total: number;
    valor_pago_sinal: number;
    reserva_fixa_id: number | null;
    forma_pagamento: string;
    pago: boolean;
    status?: string;
    cliente_nome?: string;
    cliente_id?: number | null;
    clientes: { nome: string } | null;
    presenca?: string | null;
  }
  interface SlotAgenda {
    inicio: string;
    fim: string;
    turno: string;
    valor: number;
    status: string;
  }
  interface PagamentoRegistrado {
    id: number;
    reserva_id: number;
    valor: number;
    forma_pagamento: string;
    status: string;
    data_confirmacao: string | null;
    created_at: string;
  }

  const [mensalistas, setMensalistas] = useState<Mensalista[]>([]);
  const [clientes, setClientes] = useState<any[]>([]);
  const [alertas, setAlertas] = useState<any[]>([]);
  const [produtos, setProdutos] = useState<Produto[]>([]);
  const [listaReservas, setListaReservas] = useState<ReservaCompleta[]>([]);
  const [listaPagamentos, setListaPagamentos] = useState<PagamentoRegistrado[]>([]);
  const [itensCarrinho, setItensCarrinho] = useState<any[]>([]);
  const [itensReservaMap, setItensReservaMap] = useState<Record<number, any[]>>({});
  // Carrinho de venda/aluguel DIRETO (sem reserva de horário)
  const [vendaDiretaCarrinho, setVendaDiretaCarrinho] = useState<any[]>([]);
  const [vendaDiretaClienteNome, setVendaDiretaClienteNome] = useState("");
  const [finalizandoVendaDireta, setFinalizandoVendaDireta] = useState(false);

  // --- CARREGAMENTO ---
  const buscarDadosIniciais = async () => {
    const { data: config } = await supabase.from("configuracoes").select("valor").eq("chave", "manutencao").single();
    if (config) setIsMaintenance(config.valor === "true");

    const { data: pixKey } = await supabase.from("configuracoes").select("valor").eq("chave", "pix_chave").single();
    if (pixKey?.valor) setPixChaveEstatica(pixKey.valor);

    const { data: prod } = await supabase.from("produtos").select("*").eq("ativo", true);
    if (prod)
      setProdutos(
        prod.map((p) => ({
          id: p.id,
          nome: p.nome,
          tipo: p.tipo || "venda",
          preco: p.preco_venda ?? p.preco_aluguel ?? 0,
          preco_venda: p.preco_venda,
          preco_aluguel: p.preco_aluguel,
          estoque: p.quantidade_estoque ?? 0,
        })),
      );

    const { data: cli } = await supabase.from("clientes").select("*");
    if (cli)
      setClientes(
        cli.map((c) => ({
          id: c.id,
          nome: [c.nome, c.sobrenome].filter(Boolean).join(" "),
          telefone: c.telefone || "",
          isVip: c.tipo === "mensalista",
          reservas_concluidas: c.reservas_concluidas || 0,
          pontos_fidelidade: c.pontos_fidelidade || 0,
        })),
      );

    const { data: obs } = await supabase.from("observacoes_clientes").select("*");
    if (obs)
      setAlertas(
        obs.map((o) => ({
          id: o.id,
          cliente: o.cliente_nome,
          cliente_id: o.cliente_id,
          obs: o.observacao,
          tipo: o.tipo || "neutra",
          alerta: !!o.alerta,
        })),
      );

    // Buscar itens_reserva para mostrar consumo na agenda
    const { data: itens } = await supabase
      .from("itens_reserva")
      .select("*, produtos(nome, preco_venda, preco_aluguel, tipo)");
    if (itens) {
      const map: Record<number, any[]> = {};
      itens.forEach((it: any) => {
        if (!it.reserva_id) return;
        if (!map[it.reserva_id]) map[it.reserva_id] = [];
        map[it.reserva_id].push(it);
      });
      setItensReservaMap(map);
    }

    buscarMensalistas();
    carregarReservasFinancas();
  };

  // Buscar nome e ID do funcionário logado
  useEffect(() => {
    const buscarFuncionario = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        const { data: func } = await supabase
          .from("funcionarios")
          .select("id, nome, sobrenome")
          .eq("email_corporativo", user.email)
          .single();
        if (func) {
          setFuncionarioNome([func.nome, func.sobrenome].filter(Boolean).join(" "));
          setFuncionarioId(func.id);
        } else {
          // Fallback: try matching by regular email
          const { data: func2 } = await supabase
            .from("funcionarios")
            .select("id, nome, sobrenome")
            .eq("email", user.email)
            .single();
          if (func2) {
            setFuncionarioNome([func2.nome, func2.sobrenome].filter(Boolean).join(" "));
            setFuncionarioId(func2.id);
          } else {
            setFuncionarioNome(localStorage.getItem("userName") || "Atendente");
            setFuncionarioId(null);
          }
        }
      }
    };
    buscarFuncionario();
  }, []);

  const buscarMensalistas = async () => {
    const { data } = await supabase.from("clientes").select("*").eq("tipo", "mensalista");
    if (data)
      setMensalistas(
        data.map((d) => ({
          id: d.id,
          nome: d.nome,
          dia: d.dia_fixo || "",
          horario: d.horario_fixo || "",
          metodoPgto: d.forma_pagamento || "",
          status_pagamento: d.status_pagamento,
          observacao: d.observacoes,
        })),
      );
  };

  const carregarReservasFinancas = async () => {
    const { data } = await supabase
      .from("reservas")
      .select("*, clientes ( nome )")
      .order("data_reserva", { ascending: false })
      .order("horario_inicio", { ascending: true })
      .order("created_at", { ascending: false });
    if (data) setListaReservas(data as unknown as ReservaCompleta[]);
    const { data: pgtos } = await supabase.from("pagamentos").select("*").in("status", ["aprovado", "pago"]);
    if (pgtos) {
      // DEDUPLICAÇÃO: Evita contar PIX duplicados (mesmo id_mercado_pago aparecendo
      // como "pago" via webhook e como "aprovado" inserido manualmente).
      const seenMP = new Set<string>();
      const seenOrphanPix = new Set<number>();
      const dedup = (pgtos as any[]).filter((p) => {
        if (p.forma_pagamento === "pix") {
          if (p.id_mercado_pago) {
            const key = `${p.reserva_id}-${p.id_mercado_pago}`;
            if (seenMP.has(key)) return false;
            seenMP.add(key);
            return true;
          }
          // PIX sem id_mercado_pago = legado/órfão: conta só 1 por reserva
          if (seenOrphanPix.has(p.reserva_id)) return false;
          seenOrphanPix.add(p.reserva_id);
        }
        return true;
      });
      setListaPagamentos(dedup as unknown as PagamentoRegistrado[]);
    }
  };

  useEffect(() => {
    buscarDadosIniciais();
  }, []);

  // Realtime: escutar pagamentos confirmados para notificar atendente
  useEffect(() => {
    const channel = supabase
      .channel("pagamentos-atendente")
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "pagamentos" }, async (payload) => {
        const pgto = payload.new as any;
        if (pgto.status !== "pago") return;
        const { data: reserva } = await supabase
          .from("reservas")
          .select("cliente_nome, valor_total")
          .eq("id", pgto.reserva_id)
          .single();
        if (reserva) {
          setNotificacaoPagamento({ show: true, cliente: reserva.cliente_nome || "Cliente", valor: pgto.valor });
          toast({
            title: "💰 Pagamento Recebido!",
            description: `${reserva.cliente_nome} pagou R$ ${Number(pgto.valor).toFixed(2)} via PIX`,
          });
          carregarReservasFinancas();
          buscarDadosIniciais();
        }
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  // Comissão
  useEffect(() => {
    if (!funcionarioId) return;
    const buscarComissao = async () => {
      const { data } = await supabase.from("reservas").select("comissao_valor").eq("atendente_id", funcionarioId);
      const total = data?.reduce((acc, curr) => acc + (Number(curr.comissao_valor) || 0), 0) || 0;
      setTotalComissao(total);
    };
    buscarComissao();
  }, [funcionarioId]);

  // Manutenção polling
  useEffect(() => {
    const interval = setInterval(async () => {
      const { data: config } = await supabase.from("configuracoes").select("valor").eq("chave", "manutencao").single();
      if (config) setIsMaintenance(config.valor === "true");
      await supabase.rpc("cancelar_reservas_pix_expiradas");
    }, 30000);
    return () => clearInterval(interval);
  }, []);

  // --- LÓGICA DO CALENDÁRIO ---
  const diasMes = useMemo(() => {
    const start = new Date(mesAtual.getFullYear(), mesAtual.getMonth(), 1);
    const end = new Date(mesAtual.getFullYear(), mesAtual.getMonth() + 1, 0);
    const days: (Date | null)[] = [];
    for (let i = 0; i < start.getDay(); i++) days.push(null);
    for (let i = 1; i <= end.getDate(); i++) days.push(new Date(mesAtual.getFullYear(), mesAtual.getMonth(), i));
    return days;
  }, [mesAtual]);

  const selecionarDia = useCallback((date: Date) => {
    setDiaSelecionado(date);
    setMesAtual(new Date(date.getFullYear(), date.getMonth(), 1));
  }, []);

  const alterarDiaSelecionado = useCallback((dias: number) => {
    setDiaSelecionado((atual) => {
      const novoDia = new Date(atual.getFullYear(), atual.getMonth(), atual.getDate() + dias);
      setMesAtual(new Date(novoDia.getFullYear(), novoDia.getMonth(), 1));
      return novoDia;
    });
  }, []);

  const dataFinanceiroInput = diaSelecionado.toLocaleDateString("sv-SE");

  const gerarSlotsAgenda = (duracaoMinutos: number): SlotAgenda[] => {
    const slots: SlotAgenda[] = [];
    const periodos = [
      { inicio: 9, fim: 18 },
      { inicio: 18, fim: 22 },
    ];
    for (const periodo of periodos) {
      let atual = periodo.inicio;
      while (atual + duracaoMinutos / 60 <= periodo.fim) {
        const horas = Math.floor(atual);
        const minutos = (atual % 1) * 60;
        const inicio = `${String(horas).padStart(2, "0")}:${String(minutos).padStart(2, "0")}`;
        const totalMinutosFim = horas * 60 + minutos + duracaoMinutos;
        const fim = `${String(Math.floor(totalMinutosFim / 60)).padStart(2, "0")}:${String(totalMinutosFim % 60).padStart(2, "0")}`;
        const valorBase = horas >= 18 ? 140 : 100;
        slots.push({
          inicio,
          fim,
          turno: horas >= 18 ? "Noturno" : "Diurno",
          valor: (valorBase * duracaoMinutos) / 60,
          status: "livre",
        });
        atual += 0.5;
      }
    }
    return slots;
  };

  const listaSlotsAgendamento = useMemo(() => {
    const slotsCalculados = gerarSlotsAgenda(Number(duracao));
    const dataFormatada = diaSelecionado.toLocaleDateString("sv-SE");
    return slotsCalculados.map((slot) => {
      const reservaEncontrada = listaReservas?.find((r) => {
        if (r.data_reserva === dataFormatada && r.horario_inicio === slot.inicio && r.status !== "cancelada")
          return true;
        return false;
      });
      let slotStatus = "livre";
      if (reservaEncontrada) {
        // Verde (reservado) só quando efetivamente pago.
        // Amarelo (pendente) para qualquer reserva ativa ainda não paga
        // (inclui status 'pendente' e 'confirmada' aguardando pagamento na hora).
        slotStatus = reservaEncontrada.pago ? "reservado" : "pendente";
      }
      return { ...slot, status: slotStatus, detalhes: reservaEncontrada || null };
    });
  }, [duracao, listaReservas, diaSelecionado]);

  // --- FUNÇÕES ---
  const playApito = () => {
    new Audio("/sound/apito.mp3").play().catch(() => {});
  };
  const playTorcida = () => {
    new Audio("/sound/torcida.mp3").play().catch(() => {});
  };

  const adicionarAoCarrinho = (produto: any) => {
    setItensCarrinho([...itensCarrinho, { ...produto, idUnico: Date.now() }]);
    toast({ title: "Adicionado", description: `${produto.nome} somado à reserva.` });
  };
  const removerDoCarrinho = (idUnico: number) => {
    setItensCarrinho(itensCarrinho.filter((item) => item.idUnico !== idUnico));
  };

  const totalCarrinho = useMemo(() => itensCarrinho.reduce((acc, item) => acc + item.preco, 0), [itensCarrinho]);

  // ---- VENDA / ALUGUEL DIRETO (sem reserva de horário) ----
  const adicionarVendaDireta = (produto: any, modo: "venda" | "aluguel") => {
    const preco = modo === "venda" ? Number(produto.preco_venda || 0) : Number(produto.preco_aluguel || 0);
    if (preco <= 0) {
      toast({ variant: "destructive", title: "Sem preço", description: `Não há preço de ${modo} para este produto.` });
      return;
    }
    if ((produto.estoque ?? 0) <= 0) {
      toast({ variant: "destructive", title: "Sem estoque" });
      return;
    }
    setVendaDiretaCarrinho((prev) => {
      const idx = prev.findIndex((it) => it.produto_id === produto.id && it.modo === modo);
      if (idx >= 0) {
        const copy = [...prev];
        if (copy[idx].quantidade + 1 > produto.estoque) {
          toast({ variant: "destructive", title: "Estoque insuficiente" });
          return prev;
        }
        copy[idx] = { ...copy[idx], quantidade: copy[idx].quantidade + 1 };
        return copy;
      }
      return [
        ...prev,
        {
          idUnico: Date.now() + Math.random(),
          produto_id: produto.id,
          nome: produto.nome,
          modo,
          preco_unitario: preco,
          quantidade: 1,
          estoque_max: produto.estoque,
        },
      ];
    });
  };

  const removerVendaDireta = (idUnico: number) => {
    setVendaDiretaCarrinho((prev) => prev.filter((it) => it.idUnico !== idUnico));
  };

  const ajustarQtdVendaDireta = (idUnico: number, delta: number) => {
    setVendaDiretaCarrinho((prev) =>
      prev.map((it) => {
        if (it.idUnico !== idUnico) return it;
        const nova = it.quantidade + delta;
        if (nova < 1) return it;
        if (nova > it.estoque_max) {
          toast({ variant: "destructive", title: "Estoque insuficiente" });
          return it;
        }
        return { ...it, quantidade: nova };
      }),
    );
  };

  const totalVendaDireta = useMemo(
    () => vendaDiretaCarrinho.reduce((acc, it) => acc + it.preco_unitario * it.quantidade, 0),
    [vendaDiretaCarrinho],
  );

  const finalizarVendaDireta = async () => {
    if (vendaDiretaCarrinho.length === 0) {
      toast({ variant: "destructive", title: "Carrinho vazio" });
      return;
    }
    setFinalizandoVendaDireta(true);
    try {
      const nomeCliente = vendaDiretaClienteNome.trim() || "Balcão";
      const hojeStr = new Date().toLocaleDateString("sv-SE");
      const agoraHora = new Date().toTimeString().slice(0, 5);

      const { data: reserva, error: resErr } = await supabase
        .from("reservas")
        .insert([
          {
            cliente_nome: nomeCliente,
            data_reserva: hojeStr,
            horario_inicio: agoraHora,
            horario_fim: agoraHora,
            duracao: 0,
            valor_total: totalVendaDireta,
            valor_restante: totalVendaDireta,
            valor_pago_sinal: 0,
            tipo: "venda_direta",
            status: "confirmada",
            pago: false,
            funcionario_id: funcionarioId || undefined,
            atendente_id: funcionarioId || undefined,
            observacoes: "🛒 Venda/Aluguel direto de balcão",
          },
        ])
        .select()
        .single();

      if (resErr) throw resErr;

      const itensPayload = vendaDiretaCarrinho.map((it) => ({
        reserva_id: reserva.id,
        produto_id: it.produto_id,
        tipo: it.modo,
        quantidade: it.quantidade,
        preco_unitario: it.preco_unitario,
        subtotal: it.preco_unitario * it.quantidade,
        pago: false,
      }));
      const { error: itErr } = await supabase.from("itens_reserva").insert(itensPayload);
      if (itErr) throw itErr;

      // Baixa estoque (venda e aluguel saem do estoque; aluguel volta via devolução)
      for (const it of vendaDiretaCarrinho) {
        const prod = produtos.find((p) => p.id === it.produto_id);
        if (prod) {
          const novoEst = Math.max((prod.estoque || 0) - it.quantidade, 0);
          await supabase.from("produtos").update({ quantidade_estoque: novoEst }).eq("id", it.produto_id);
        }
      }

      toast({
        title: "🛒 Venda registrada!",
        description: `Aguardando baixa no Financeiro — Total R$ ${totalVendaDireta.toFixed(2)}.`,
      });
      setVendaDiretaCarrinho([]);
      setVendaDiretaClienteNome("");
      buscarDadosIniciais();
    } catch (e: any) {
      toast({ variant: "destructive", title: "Erro ao finalizar", description: e.message });
    } finally {
      setFinalizandoVendaDireta(false);
    }
  };

  // Cadastrar novo cliente
  const handleCadastrarCliente = async (): Promise<{
    id: number;
    nome: string;
    email: string;
    senha: string;
    telefone: string;
  } | null> => {
    if (!novoClienteForm.nome.trim()) {
      toast({ variant: "destructive", title: "Nome obrigatório" });
      return null;
    }
    if (!novoClienteForm.email.trim() && !novoClienteForm.telefone.trim()) {
      toast({ variant: "destructive", title: "Informe e-mail ou telefone" });
      return null;
    }
    const senha = novoClienteForm.senha;
    if (senha.length < 8 || !/[A-Z]/.test(senha) || !/[a-z]/.test(senha) || !/[!@#$%^&*(),.?":{}|<>]/.test(senha) || !/\d/.test(senha)) {
      toast({ variant: "destructive", title: "Senha inválida", description: "A senha não atende aos requisitos de segurança." });
      return null;
    }
    if (senha !== novoClienteForm.confirmarSenha) {
      toast({ variant: "destructive", title: "Senhas diferentes", description: "A confirmação de senha não confere." });
      return null;
    }
    const senhaGerada = senha;
    try {
      const { data: cli, error } = await supabase
        .from("clientes")
        .insert([
          {
            nome: novoClienteForm.nome.trim(),
            sobrenome: novoClienteForm.sobrenome.trim() || null,
            telefone: novoClienteForm.telefone.trim() || null,
            email: novoClienteForm.email.trim() || null,
            senha: senhaGerada, // será hasheada pelo trigger se existir, senão salva plain
            tipo: "avulso",
            cadastrado_por: funcionarioNome || "atendente",
          },
        ])
        .select()
        .single();
      if (error) throw error;
      // Atualizar senha com hash via RPC (only if email provided)
      if (novoClienteForm.email.trim()) {
        await supabase.rpc("redefinir_senha_cliente", {
          p_email: novoClienteForm.email.trim(),
          p_nova_senha: senhaGerada,
        });
      }

      setClienteSelecionadoId(cli.id);
      setClienteNomeBusca([cli.nome, cli.sobrenome].filter(Boolean).join(" "));
      setMostrarCadastroCliente(false);
      toast({ title: "✅ Cliente cadastrado!" });
      buscarDadosIniciais();

      // Retornar dados para envio WhatsApp posterior
      return {
        id: cli.id,
        nome: [cli.nome, cli.sobrenome].filter(Boolean).join(" "),
        email: novoClienteForm.email.trim(),
        senha: senhaGerada,
        telefone: novoClienteForm.telefone.trim(),
      };
    } catch (e: any) {
      toast({ variant: "destructive", title: "Erro ao cadastrar", description: e.message });
      return null;
    }
  };

  // Sugestões de clientes filtradas
  const clientesFiltrados = useMemo(() => {
    if (!clienteNomeBusca.trim()) return [];
    return clientes.filter((c) => c.nome.toLowerCase().includes(clienteNomeBusca.toLowerCase())).slice(0, 8);
  }, [clientes, clienteNomeBusca]);

  // Marca presença do cliente numa reserva (compareceu | faltou | cancelou | pendente)
  const marcarPresenca = async (reservaId: number, presenca: string) => {
    const { error } = await supabase.from("reservas").update({ presenca }).eq("id", reservaId);
    if (error) {
      toast({ variant: "destructive", title: "Erro ao atualizar presença", description: error.message });
      return;
    }
    setListaReservas((prev) => prev.map((r) => (r.id === reservaId ? { ...r, presenca } : r)));
    toast({ title: "Presença atualizada", description: presenca.toUpperCase() });
  };

  async function handleAgendar(slot: any, clienteNome: string, turno_id: number, clienteIdOverride?: number) {
    if (!clienteNome) return toast({ variant: "destructive", title: "Nome obrigatório" });
    const duracaoMin = parseInt(duracao, 10);
    setLoading(true);
    try {
      const horaH = parseInt(slot.inicio || slot, 10);
      const valorBaseHora = horaH >= 18 ? 140 : 100;
      const valorReserva = (valorBaseHora * duracaoMin) / 60;
      const totalProdutos = itensCarrinho.reduce((acc: number, item: any) => acc + item.preco, 0);
      const valorTotalReserva = tipoReservaAtendente === "pacote" ? valorReserva * 4 : valorReserva;
      // Desconto do pacote SOMENTE para pagamento antecipado (PIX ou dinheiro no ato).
      // Para "antes do jogo" (pagamento na hora) e "fidelidade", NÃO aplica desconto.
      const aplicaDescontoPacote =
        tipoReservaAtendente === "pacote" && (metodoPgto === "pix" || metodoPgto === "dinheiro");
      const descontoPacote = aplicaDescontoPacote ? 40 : 0;
      const totalGeral = valorTotalReserva + totalProdutos - descontoPacote;

      const slotInicio = typeof slot === "string" ? slot : slot.inicio;
      const slotFim = typeof slot === "string" ? "" : slot.fim;

      const clienteId = clienteIdOverride || clienteSelecionadoId || undefined;
      const formaPgto = metodoPgto === "antecipado" ? "antes_do_jogo" : metodoPgto;

      // CARTÃO FIDELIDADE: valida que o cliente tem 10+ jogos antes de criar a reserva
      if (metodoPgto === "fidelidade") {
        if (!clienteId) {
          toast({ variant: "destructive", title: "Cliente obrigatório", description: "Selecione um cliente cadastrado para usar o cartão fidelidade." });
          setLoading(false);
          return;
        }
        const clienteAlvo = clientes.find((c: any) => c.id === clienteId);
        if (!clienteAlvo || (clienteAlvo.reservas_concluidas || 0) < 10) {
          toast({ variant: "destructive", title: "Cartão indisponível", description: `Cliente tem ${clienteAlvo?.reservas_concluidas || 0}/10 jogos.` });
          setLoading(false);
          return;
        }
      }

      const isFidelidade = metodoPgto === "fidelidade";
      const valorFinal = isFidelidade ? 0 : totalGeral;

      // Para pacote, gerar 4 datas semanais (mesmo dia da semana, +7 dias entre cada jogo)
      const isPacote = tipoReservaAtendente === "pacote";
      const datasReserva: string[] = [];
      if (isPacote) {
        const baseDate = new Date(diaSelecionado.getFullYear(), diaSelecionado.getMonth(), diaSelecionado.getDate());
        for (let i = 0; i < 4; i++) {
          const novaData = new Date(baseDate);
          novaData.setDate(baseDate.getDate() + i * 7);
          datasReserva.push(novaData.toLocaleDateString("sv-SE"));
        }
      } else {
        datasReserva.push(diaSelecionado.toLocaleDateString("sv-SE"));
      }

      // Valor por jogo (pacote) ou valor total (avulsa)
      const valorPorJogo = isPacote ? valorFinal / 4 : valorFinal;
      const restantePorJogo = isPacote ? totalGeral / 4 : totalGeral;
      // Tag única para vincular as 4 reservas do mesmo pacote
      const pacoteTag = isPacote ? `[PACOTE-${Date.now()}]` : "";

      const reservasParaInserir = datasReserva.map((dataRes, idx) => ({
        cliente_nome: clienteNome,
        data_reserva: dataRes,
        horario_inicio: slotInicio,
        horario_fim: slotFim,
        duracao: duracaoMin,
        valor_total: valorPorJogo,
        forma_pagamento: formaPgto,
        tipo: tipoReservaAtendente,
        cliente_id: clienteId,
        funcionario_id: funcionarioId || undefined,
        atendente_id: funcionarioId || undefined,
        pago: isFidelidade,
        valor_restante: isFidelidade ? 0 : restantePorJogo,
        valor_pago_sinal: 0,
        status: metodoPgto === "pix" ? "pendente" : "confirmada",
        turno_id,
        observacoes: isFidelidade
          ? "⚽ Cortesia Cartão Fidelidade"
          : isPacote
            ? `Pacote 4 jogos - Jogo ${idx + 1}/4 ${pacoteTag}`
            : undefined,
        data_pagamento: isFidelidade ? new Date().toISOString() : undefined,
      }));

      const { data: reservasInseridas, error: resError } = await supabase
        .from("reservas")
        .insert(reservasParaInserir)
        .select();

      if (resError) throw resError;

      const reserva = reservasInseridas[0];
      setReservaIdAtual(reserva.id);
      setReservaCriada(true);

      // Itens de carrinho vinculados apenas à primeira reserva (jogo 1)
      if (itensCarrinho.length > 0) {
        await supabase.from("itens_reserva").insert(
          itensCarrinho.map((item) => ({
            reserva_id: reserva.id,
            produto_id: item.id,
            tipo: item.tipo,
            quantidade: 1,
            preco_unitario: item.preco,
            subtotal: item.preco,
          })),
        );
      }

      if (isFidelidade) {
        // Resgatar cortesia: subtrai 10 jogos
        await supabase.rpc("resgatar_fidelidade_cliente", { cli_id: clienteId });
        // Registra pagamento "cortesia" R$0 para histórico
        await supabase.from("pagamentos").insert([
          {
            reserva_id: reserva.id,
            valor: 0,
            status: "aprovado",
            tipo: "cortesia",
            forma_pagamento: "fidelidade",
            data_confirmacao: new Date().toISOString(),
          },
        ]);
        playTorcida();
        toast({ title: "⚽ Cortesia Aplicada!", description: "Reserva grátis confirmada. Contador de fidelidade reduzido em 10." });
      } else if (metodoPgto === "dinheiro") {
        playTorcida();
        setIsTermosAberto(true);
        setAceitouTermos(false);
      } else if (metodoPgto === "antecipado") {
        // Antecipado = agendar, pagamento será cobrado antes do jogo
        playTorcida();
        setIsTermosAberto(true);
        setAceitouTermos(false);
      } else {
        playApito();
      }

      setItensCarrinho([]);
      buscarDadosIniciais();
    } catch (error: any) {
      toast({ variant: "destructive", title: "Erro", description: error.message });
    } finally {
      setLoading(false);
    }
  }

  const handleGerarPixIntegral = async (valorOriginal: number, descontoValor: number) => {
    if (reservaIdAtual) {
      await gerarPagamentoPix(
        valorOriginal,
        `Reserva Arena Cedro`,
        reservaIdAtual,
        undefined,
        undefined,
        "integral",
        descontoValor,
      );
    }
  };

  const handleGerarPixLivre = async (valorOriginal: number) => {
    if (reservaIdAtual) {
      await gerarPagamentoPix(
        valorOriginal,
        `Reserva Arena Cedro (PIX Livre)`,
        reservaIdAtual,
        undefined,
        undefined,
        "adiantamento",
        0,
      );
    }
  };

  const handlePixTimeout = async () => {
    if (reservaIdAtual) {
      await supabase.from("reservas").update({ status: "cancelada" }).eq("id", reservaIdAtual);
      setReservaIdAtual(null);
      setReservaCriada(false);
      limparPix();
      carregarReservasFinancas();
    }
  };

  const handlePixConfirmadoAtendente = async () => {
    if (reservaIdAtual) {
      const { data: reserva } = await supabase
        .from("reservas")
        .select("cliente_id, valor_restante")
        .eq("id", reservaIdAtual)
        .single();
      if (reserva?.cliente_id && Number(reserva.valor_restante || 0) <= 0) {
        await supabase.rpc("incrementar_fidelidade", { cli_id: reserva.cliente_id });
        await avisarSeFidelidadeCompleta(reserva.cliente_id);
      }
    }
    toast({ title: "Pagamento confirmado!" });
    setIsTermosAberto(true);
    setAceitouTermos(false);
    carregarReservasFinancas();
    buscarDadosIniciais();
  };

  const handleRemarcarAtendente = async () => {
    if (!remarcarReserva?.id || !remarcarData) return;
    try {
      const { error } = await supabase
        .from("reservas")
        .update({ data_reserva: remarcarData })
        .eq("id", remarcarReserva.id);
      if (error) throw error;
      toast({
        title: "Reserva remarcada!",
        description: `Nova data: ${new Date(remarcarData + "T00:00:00").toLocaleDateString("pt-BR")}`,
      });
      setRemarcarModal(false);
      carregarReservasFinancas();
    } catch (e: any) {
      toast({ variant: "destructive", title: "Erro", description: e.message });
    }
  };

  const avisarSeFidelidadeCompleta = async (cliId: number) => {
    const { data: cli } = await supabase.from("clientes").select("nome, sobrenome, telefone, reservas_concluidas").eq("id", cliId).maybeSingle();
    if (cli && Number(cli.reservas_concluidas) === 10) {
      const nome = `${cli.nome}${cli.sobrenome ? " " + cli.sobrenome : ""}`;
      const ok = enviarAvisoFidelidadeCompleta(nome, cli.telefone);
      toast({ title: "🏆 Cartão fidelidade completo!", description: ok ? `Mensagem aberta no WhatsApp de ${nome}.` : `${nome} não tem telefone cadastrado para receber o aviso.` });
    }
  };

  const handleLiquidarReserva = async (id: number, valorPago: number, metodo: string) => {
    try {
      const { data: reserva } = await supabase
        .from("reservas")
        .select("cliente_id, valor_total")
        .eq("id", id)
        .single();

      // CARTÃO FIDELIDADE: cobertura 100% do valor restante (cortesia).
      // Valida 10+ jogos via RPC, registra pagamento R$0 com forma "fidelidade",
      // marca a reserva como totalmente paga e reseta -10 do contador.
      if (metodo === "fidelidade") {
        if (!reserva?.cliente_id) {
          toast({ variant: "destructive", title: "Cliente obrigatório", description: "Reserva sem cliente cadastrado não pode usar cartão fidelidade." });
          return;
        }
        const { data: resgateOk, error: resgateErr } = await supabase.rpc("resgatar_fidelidade_cliente", { cli_id: reserva.cliente_id });
        if (resgateErr) throw resgateErr;
        if (!resgateOk) {
          toast({ variant: "destructive", title: "Cartão indisponível", description: "Cliente precisa de 10 jogos completos para resgatar a cortesia." });
          return;
        }

        const restante = Number(reserva?.valor_total || 0) - Number(valorPago || 0);
        // Registra um pagamento "fidelidade" cobrindo o valor restante (R$0 financeiro)
        await supabase.from("pagamentos").insert([
          {
            reserva_id: id,
            valor: Math.max(restante, 0),
            status: "aprovado",
            tipo: "cortesia",
            forma_pagamento: "fidelidade",
            data_confirmacao: new Date().toISOString(),
          },
        ]);

        await supabase
          .from("reservas")
          .update({
            valor_pago_sinal: Number(reserva?.valor_total || 0),
            valor_restante: 0,
            forma_pagamento: "fidelidade",
            pago: true,
            data_pagamento: new Date().toISOString(),
            status: "confirmada",
          })
          .eq("id", id);

        toast({ title: "⚽ Cortesia Aplicada", description: "Cartão fidelidade resgatado. Saldo atualizado." });
        setLiquidarValorCustom("");
        limparPixFinanceiro();
        carregarReservasFinancas();
        buscarDadosIniciais();
        return;
      }

      // Para PIX, o pagamento JÁ foi inserido pela edge `criar-pix` e confirmado
      // pelo webhook do Mercado Pago — NÃO inserir de novo (causava duplicação).
      // Para dinheiro, inserimos manualmente como aprovado.
      const metodoOriginal = metodo;
      if (metodo === "pix_email") metodo = "pix";
      if (metodoOriginal !== "pix") {
        await supabase.from("pagamentos").insert([
          {
            reserva_id: id,
            valor: valorPago,
            status: "aprovado",
            tipo: "parcial",
            forma_pagamento: metodo,
            data_confirmacao: new Date().toISOString(),
          },
        ]);
      }

      // Recalcular total pago a partir de TODOS os pagamentos confirmados
      // (PIX = "pago" via webhook MP, dinheiro = "aprovado")
      // DEDUPLICA por id_mercado_pago para evitar somar PIX duplicados
      const { data: pagamentos } = await supabase
        .from("pagamentos")
        .select("valor, forma_pagamento, id_mercado_pago")
        .eq("reserva_id", id)
        .in("status", ["aprovado", "pago"]);
      const seenMP = new Set<string>();
      const pagamentosUnicos = (pagamentos || []).filter((p: any) => {
        if (p.forma_pagamento === "pix" && p.id_mercado_pago) {
          if (seenMP.has(p.id_mercado_pago)) return false;
          seenMP.add(p.id_mercado_pago);
        }
        return true;
      });
      const totalJaPago = pagamentosUnicos.reduce((a, p: any) => a + Number(p.valor), 0);
      const valorRestante = Math.max(Number(reserva?.valor_total || 0) - totalJaPago, 0);
      const pagamentoCompleto = valorRestante <= 0 && totalJaPago > 0;

      const updateData: any = {
        valor_pago_sinal: totalJaPago,
        valor_restante: valorRestante,
        forma_pagamento: metodo,
      };
      if (pagamentoCompleto) {
        updateData.pago = true;
        updateData.data_pagamento = new Date().toISOString();
        updateData.status = "confirmada";
      }

      const { error } = await supabase
        .from("reservas")
        .update(updateData)
        .eq("id", id);
      if (error) throw error;

      if (pagamentoCompleto && reserva?.cliente_id) {
        await supabase.rpc("incrementar_fidelidade", { cli_id: reserva.cliente_id });
        await avisarSeFidelidadeCompleta(reserva.cliente_id);
      }
      toast({ title: pagamentoCompleto ? "✅ Pagamento Total Confirmado" : "💰 Pagamento Parcial Registrado" });
      setLiquidarValorCustom("");
      limparPixFinanceiro();
      carregarReservasFinancas();
      buscarDadosIniciais();
    } catch (e: any) {
      toast({ variant: "destructive", title: "Erro", description: e.message });
    }
  };

  // Gerar PIX para financeiro (dar baixa)
  const handleGerarPixFinanceiro = async (reservaId: number, valor: number) => {
    await gerarPixFinanceiro(valor, `Pagamento restante Arena Cedro`, reservaId, undefined, undefined, "parcial", 0);
  };

  // VIP handlers
  const handleEditarVip = async (id: number) => {
    const { error } = await supabase
      .from("clientes")
      .update({
        dia_fixo: editVipForm.dia,
        horario_fixo: editVipForm.horario,
        forma_pagamento: editVipForm.metodoPgto,
      })
      .eq("id", id);
    if (!error) {
      toast({ title: "VIP atualizado!" });
      setEditandoVipId(null);
      buscarMensalistas();
    }
  };

  const handleCancelarVip = async (id: number) => {
    if (!confirm("Cancelar este horário fixo?")) return;
    const { error } = await supabase
      .from("clientes")
      .update({ tipo: "avulso", dia_fixo: null, horario_fixo: null })
      .eq("id", id);
    if (!error) {
      toast({ title: "Horário fixo cancelado", variant: "destructive" });
      buscarMensalistas();
    }
  };

  const handleDevolverEstoque = async (reservaId: number) => {
    try {
      await supabase.rpc("devolver_estoque_aluguel", { p_reserva_id: reservaId });
      toast({ title: "Estoque devolvido!", description: "Itens alugados retornaram ao estoque." });
      buscarDadosIniciais();
    } catch (e: any) {
      toast({ variant: "destructive", title: "Erro", description: e.message });
    }
  };

  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/adminlogin");
  };

  const gerarRelatorioFiscal = (dataStr: string, pix: number, dinheiro: number, reservasDoDia: ReservaCompleta[]) => {
    import("jspdf").then(({ default: jsPDF }) => {
      const reservasPagas = reservasDoDia.filter((r) => r.pago);
      const total = pix + dinheiro;
      const qtdReservas = reservasPagas.length;
      const w = 80;
      const ML = 5;              // margem esquerda
      const MR = w - 5;          // margem direita

      // Desenha todo o cupom e devolve a altura final usada (mm).
      const desenhar = (doc: any) => {
        let y = 7;
        // TUDO EM NEGRITO para impressão térmica mais nítida
        doc.setFont("courier", "bold");

        // === CABEÇALHO ===
        doc.setFontSize(12);
        doc.text("ARENA CEDRO", w / 2, y, { align: "center" });
        y += 4.5;
        doc.setFontSize(7);
        doc.text("Beach Tennis & Society", w / 2, y, { align: "center" });
        y += 4;

        doc.setLineWidth(0.5);
        doc.line(ML, y, MR, y);
        y += 4;

        doc.setFontSize(9);
        doc.text("FECHAMENTO DE CAIXA", w / 2, y, { align: "center" });
        y += 5;

        // === INFORMACOES ===
        doc.setFontSize(7);
        doc.text(`Data:     ${new Date(dataStr + "T00:00:00").toLocaleDateString("pt-BR")}`, ML, y);
        y += 3.5;
        doc.text(`Emissao:  ${new Date().toLocaleString("pt-BR")}`, ML, y);
        y += 3.5;
        doc.text(`Operador: ${funcionarioNome}`, ML, y);
        y += 3.5;

        doc.setLineWidth(0.3);
        doc.line(ML, y, MR, y);
        y += 4;

        // === RESUMO FINANCEIRO ===
        doc.setFontSize(8);
        doc.text("RESUMO FINANCEIRO", w / 2, y, { align: "center" });
        y += 4.5;

        doc.text("PIX:", ML, y);
        doc.text(`R$ ${pix.toFixed(2)}`, MR, y, { align: "right" });
        y += 3.8;

        doc.text("Dinheiro:", ML, y);
        doc.text(`R$ ${dinheiro.toFixed(2)}`, MR, y, { align: "right" });
        y += 3.5;

        doc.setLineWidth(0.4);
        doc.line(ML, y, MR, y);
        y += 4.5;

        doc.setFontSize(11);
        doc.text("TOTAL:", ML, y);
        doc.text(`R$ ${total.toFixed(2)}`, MR, y, { align: "right" });
        y += 4.5;

        doc.setFontSize(7);
        doc.text(
          `(${qtdReservas} reserva${qtdReservas !== 1 ? "s" : ""} paga${qtdReservas !== 1 ? "s" : ""})`,
          w / 2,
          y,
          { align: "center" },
        );
        y += 3.5;

        doc.setLineWidth(0.5);
        doc.line(ML, y, MR, y);
        y += 4;

        // === DETALHAMENTO DAS RESERVAS ===
        doc.setFontSize(8);
        doc.text("RESERVAS PAGAS", w / 2, y, { align: "center" });
        y += 4;

        doc.setFontSize(6);
        doc.text("HORA", ML, y);
        doc.text("CLIENTE", ML + 12, y);
        doc.text("PGTO", ML + 40, y);
        doc.text("VALOR", MR, y, { align: "right" });
        y += 1.2;
        doc.setLineWidth(0.3);
        doc.line(ML, y, MR, y);
        y += 3;

        reservasPagas.forEach((r) => {
          const nome = (r.clientes?.nome || r.cliente_nome || "Atleta").substring(0, 12);
          const hora = r.horario_inicio ? String(r.horario_inicio).substring(0, 5) : "--:--";
          const pgto = (r.forma_pagamento || "---").substring(0, 6).toUpperCase();
          const pagamentosReserva = listaPagamentos.filter((p) => p.reserva_id === r.id);
          const valorPago =
            pagamentosReserva.length > 0
              ? pagamentosReserva.reduce((a, p) => a + Number(p.valor), 0)
              : Number(r.valor_pago_sinal || r.valor_total || 0);

          doc.text(hora, ML, y);
          doc.text(nome, ML + 12, y);
          doc.text(pgto, ML + 40, y);
          doc.text(`R$${valorPago.toFixed(2)}`, MR, y, { align: "right" });
          y += 3.2;
        });

        if (reservasPagas.length === 0) {
          doc.text("Nenhuma reserva paga no dia.", w / 2, y, { align: "center" });
          y += 3.2;
        }

        y += 1.5;
        doc.setLineWidth(0.3);
        doc.line(ML, y, MR, y);
        y += 3.5;

        // === RODAPE ===
        doc.setFontSize(6);
        doc.text("Documento nao fiscal", w / 2, y, { align: "center" });
        y += 3;
        doc.text("Arena Cedro - Sistema de Gestao", w / 2, y, { align: "center" });
        y += 3;
        doc.text(`ID: ${Date.now()}`, w / 2, y, { align: "center" });

        return y + 4; // margem inferior mínima
      };

      // 1ª passada: medir a altura real do conteúdo (documento descartado)
      const docMedida = new jsPDF({ unit: "mm", format: [w, 400] });
      const alturaFinal = Math.max(40, desenhar(docMedida));

      // 2ª passada: gerar o cupom com a altura EXATA do conteúdo
      const doc = new jsPDF({ unit: "mm", format: [w, alturaFinal] });
      desenhar(doc);

      doc.autoPrint();
      window.open(doc.output("bloburl"), "_blank");
    });
  };


  const reservasFinanceiroDoDia = useMemo(() => {
    const dataStr = diaSelecionado.toLocaleDateString("sv-SE");

    return listaReservas
      .filter((r) => r.data_reserva === dataStr)
      .slice()
      .sort((a, b) => {
        const horaA = String(a.horario_inicio || "");
        const horaB = String(b.horario_inicio || "");

        if (horaA !== horaB) return horaA.localeCompare(horaB);

        const createdA = new Date((a as any).created_at || 0).getTime();
        const createdB = new Date((b as any).created_at || 0).getTime();
        return createdB - createdA;
      });
  }, [listaReservas, diaSelecionado]);

  const reservasFinanceiroAtivasDoDia = useMemo(
    () => reservasFinanceiroDoDia.filter((r) => r.status !== "cancelada"),
    [reservasFinanceiroDoDia],
  );

  const reservasFinanceiroCanceladasDoDia = useMemo(
    () => reservasFinanceiroDoDia.filter((r) => r.status === "cancelada"),
    [reservasFinanceiroDoDia],
  );

  const handleFecharCaixa = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      const dataStr = diaSelecionado.toLocaleDateString("sv-SE");

      // Pagamentos efetivamente recebidos NO DIA (mesma regra do resumoFinanceiro)
      const pagsRecebidosNoDia = listaPagamentos.filter((p) => {
        const ref = p.data_confirmacao || p.created_at;
        if (!ref) return false;
        const dataPag = new Date(ref).toLocaleDateString("sv-SE");
        return dataPag === dataStr;
      });

      // Reservas que aparecem no relatório = reservas que tiveram pagamento recebido hoje
      const reservaIdsRecebidosHoje = new Set(pagsRecebidosNoDia.map((p) => p.reserva_id));
      const reservasDoDia = listaReservas.filter((r) => reservaIdsRecebidosHoje.has(r.id));

      const pix = resumoFinanceiro.pix;
      const dinheiro = resumoFinanceiro.dinheiro;

      await supabase.from("fechamentos_caixa").insert([
        {
          data: dataStr,
          valor_pix: pix,
          valor_dinheiro: dinheiro,
          fechado_por: user?.id,
        },
      ]);

      // Gerar relatório fiscal para impressora
      gerarRelatorioFiscal(dataStr, pix, dinheiro, reservasDoDia);

      toast({ title: "Caixa Fechado!", description: "Relatório fiscal gerado para impressão." });
    } catch (err: any) {
      toast({ variant: "destructive", title: "Erro", description: err.message });
    }
  };

  // Financeiro real - soma apenas pagamentos EFETIVAMENTE RECEBIDOS no dia selecionado
  // (usa data_confirmacao ou created_at do pagamento, NÃO a data do jogo).
  // Isso evita que pagamentos antecipados de outros dias entrem no caixa do dia do jogo.
  const resumoFinanceiro = useMemo(() => {
    const dataStr = diaSelecionado.toLocaleDateString("sv-SE");

    const pagsRecebidosNoDia = listaPagamentos.filter((p) => {
      const ref = p.data_confirmacao || p.created_at;
      if (!ref) return false;
      // Converte para data local YYYY-MM-DD
      const dataPag = new Date(ref).toLocaleDateString("sv-SE");
      return dataPag === dataStr;
    });

    let pix = 0;
    let dinheiro = 0;

    pagsRecebidosNoDia.forEach((p) => {
      const val = Number(p.valor);
      if (p.forma_pagamento === "pix") pix += val;
      else if (p.forma_pagamento === "dinheiro") dinheiro += val;
      else if (p.forma_pagamento === "pix+dinheiro") {
        pix += val / 2;
        dinheiro += val / 2;
      } else if (p.forma_pagamento === "antecipado" || p.forma_pagamento === "antes_do_jogo") dinheiro += val;
    });

    // "A receber" = soma do que falta pagar nas reservas cujo JOGO é hoje
    // (independente de quando o pagamento foi/será feito)
    const reservaIdsDoDia = new Set(reservasFinanceiroAtivasDoDia.map((r) => r.id));
    const todosPagsDessasReservas = listaPagamentos.filter((p) => reservaIdsDoDia.has(p.reserva_id));
    let restante = 0;
    reservasFinanceiroAtivasDoDia.forEach((r) => {
      const totalPag = todosPagsDessasReservas
        .filter((p) => p.reserva_id === r.id)
        .reduce((a, p) => a + Number(p.valor), 0);
      const diff = Math.max(Number(r.valor_total || 0) - totalPag, 0);
      if (diff > 0) restante += diff;
    });

    return { pix, dinheiro, restante };
  }, [reservasFinanceiroAtivasDoDia, listaPagamentos, diaSelecionado]);

  return (
    <div className="min-h-screen bg-[#060a08] text-white font-sans">
      {/* HEADER */}
      <header className="w-full bg-[#0c120f] border-b border-white/5 px-6 py-3">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-6">
            <img
              src="/media/logo-arena.png"
              alt="Logo"
              className="h-40 md:h-48 w-auto object-contain transition-transform hover:scale-105"
            />
            <div className="flex flex-col">
              <span className="text-[10px] font-black uppercase text-[#22c55e] tracking-[0.3em] leading-none mb-1">
                Painel Operacional
              </span>
              <span className="text-xl font-black italic uppercase text-white">
                BEM VINDO, {(funcionarioNome || "Atendente").toUpperCase()}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden sm:flex flex-col items-end bg-[#22c55e]/10 px-4 py-1.5 rounded-2xl border border-[#22c55e]/20">
              <span className="text-[9px] font-black uppercase text-[#22c55e] tracking-widest leading-none mb-1">
                Comissão (2%)
              </span>
              <div className="flex items-baseline gap-1 leading-none">
                <span className="text-[#22c55e] font-bold text-[10px] italic">R$</span>
                <span className="text-xl font-black italic text-white">{totalComissao.toFixed(2)}</span>
              </div>
            </div>
            <Dialog>
              <DialogTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  className="border-[#22c55e] text-[#22c55e] hover:bg-[#22c55e] hover:text-black rounded-xl font-bold"
                >
                  <DollarSign size={16} className="mr-1" /> CAIXA
                </Button>
              </DialogTrigger>
              <DialogContent className="bg-[#0c120f] border-white/10 text-white rounded-[2rem] outline-none">
                <DialogHeader>
                  <DialogTitle className="italic uppercase flex items-center gap-2">
                    <DollarSign className="text-[#22c55e]" size={20} /> Resumo {diaSelecionado.toLocaleDateString()}
                  </DialogTitle>
                </DialogHeader>
                <div className="space-y-4 pt-4">
                  <div className="grid grid-cols-2 gap-2">
                    <div className="p-4 bg-white/5 rounded-xl border border-white/5">
                      <p className="text-[10px] text-gray-400 uppercase font-black">PIX</p>
                      <p className="text-xl font-black text-blue-400">R$ {resumoFinanceiro.pix.toFixed(2)}</p>
                    </div>
                    <div className="p-4 bg-white/5 rounded-xl border border-white/5">
                      <p className="text-[10px] text-gray-400 uppercase font-black">Dinheiro</p>
                      <p className="text-xl font-black text-yellow-400">R$ {resumoFinanceiro.dinheiro.toFixed(2)}</p>
                    </div>
                  </div>
                  <div className="p-4 bg-[#22c55e]/10 rounded-xl border border-[#22c55e]/20 flex justify-between items-center">
                    <span className="text-xs uppercase font-black italic">Total Recebido:</span>
                    <span className="font-black text-[#22c55e] text-xl">
                      R$ {(resumoFinanceiro.pix + resumoFinanceiro.dinheiro).toFixed(2)}
                    </span>
                  </div>
                  <div className="p-4 bg-red-500/10 rounded-xl border border-red-500/20 flex justify-between items-center">
                    <span className="text-xs uppercase font-black italic">A receber:</span>
                    <span className="font-black text-red-500">R$ {resumoFinanceiro.restante.toFixed(2)}</span>
                  </div>
                  <Button
                    onClick={() => {
                      const dataStr = diaSelecionado.toLocaleDateString("sv-SE");
                      gerarRelatorioFiscal(dataStr, resumoFinanceiro.pix, resumoFinanceiro.dinheiro, reservasFinanceiroAtivasDoDia);
                    }}
                    className="w-full bg-blue-600 hover:bg-blue-700 text-white font-black uppercase h-12 rounded-2xl"
                  >
                    <Printer size={18} className="mr-2" /> Imprimir Relatório
                  </Button>
                  <Button
                    onClick={() => {
                      if (confirm("Fechar caixa?")) handleFecharCaixa();
                    }}
                    className="w-full bg-red-600 hover:bg-red-700 text-white font-black uppercase h-14 rounded-2xl"
                  >
                    <Lock size={18} className="mr-2" /> Fechar Caixa
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
            <Button
              variant="ghost"
              size="icon"
              className="text-red-500 hover:bg-red-500/10 rounded-xl"
              onClick={() => setShowLogoutConfirm(true)}
            >
              <LogOut size={22} />
            </Button>
          </div>
        </div>
      </header>

      {/* Notificação de pagamento recebido */}
      {notificacaoPagamento?.show && (
        <div className="fixed top-4 right-4 z-50 animate-in slide-in-from-right bg-[#22c55e] text-black p-4 rounded-2xl shadow-2xl max-w-sm">
          <div className="flex items-center gap-3">
            <CheckCircle2 size={24} />
            <div>
              <p className="font-black text-sm">Pagamento Recebido!</p>
              <p className="text-xs font-bold">
                {notificacaoPagamento.cliente} pagou R$ {notificacaoPagamento.valor.toFixed(2)}
              </p>
            </div>
            <button onClick={() => setNotificacaoPagamento(null)} className="ml-2 font-black">
              ✕
            </button>
          </div>
        </div>
      )}

      <main className="max-w-7xl mx-auto p-4 md:p-8">
        {isMaintenance && (
          <div className="mb-6 p-4 bg-red-500/10 border border-red-500/30 rounded-2xl flex items-center gap-3 animate-pulse">
            <AlertTriangle className="text-red-500 shrink-0" size={24} />
            <div>
              <p className="text-red-500 font-black uppercase text-sm">⚠️ SISTEMA EM MANUTENÇÃO</p>
              <p className="text-red-400/70 text-xs">Novos agendamentos estão bloqueados.</p>
            </div>
          </div>
        )}

        <div className="flex flex-wrap gap-4 mb-6 text-xs font-bold uppercase">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-[#22c55e]" /> Disponível
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-yellow-500" /> Pgto Pendente
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-red-500" /> Reservado
          </div>
        </div>

        <Tabs defaultValue="agenda" className="space-y-6">
          <TabsList className="bg-white/5 p-1 rounded-2xl border border-white/5 w-full md:w-fit overflow-x-auto">
            <TabsTrigger value="agenda" className="px-6 font-bold uppercase italic">
              Agenda
            </TabsTrigger>
            <TabsTrigger value="clientes" className="px-6 font-bold uppercase italic">
              Clientes
            </TabsTrigger>
            <TabsTrigger value="vip" className="px-6 font-bold uppercase italic">
              Pacotes
            </TabsTrigger>
            <TabsTrigger value="produtos" className="font-black italic uppercase px-6 bg-[#22c55e]/10 text-[#22c55e]">
              Produtos
            </TabsTrigger>
            <TabsTrigger value="alertas" className="font-black italic uppercase px-6">
              Alertas
            </TabsTrigger>
            <TabsTrigger value="financeiro" className="font-black italic uppercase px-6">
              Financeiro
            </TabsTrigger>
          </TabsList>

          {/* AGENDA */}
          <TabsContent value="agenda" className="space-y-8">
            <Card className="bg-[#0c120f] border-white/5 overflow-hidden rounded-[2.5rem]">
              <div className="bg-[#22c55e] p-4 flex justify-between items-center text-black font-black uppercase text-sm">
                <button onClick={() => setMesAtual(new Date(mesAtual.getFullYear(), mesAtual.getMonth() - 1, 1))}>
                  <ChevronLeft />
                </button>
                <h2 className="italic tracking-widest">
                  {new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric" }).format(mesAtual)}
                </h2>
                <button onClick={() => setMesAtual(new Date(mesAtual.getFullYear(), mesAtual.getMonth() + 1, 1))}>
                  <ChevronRight />
                </button>
              </div>
              <div className="grid grid-cols-7 p-6 gap-2">
                {["DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SÁB"].map((d) => (
                  <div key={d} className="text-center text-[10px] text-gray-500 font-black mb-2">
                    {d}
                  </div>
                ))}
                {diasMes.map((date, i) => (
                  <button
                    key={i}
                    disabled={!date}
                    onClick={() => date && selecionarDia(date)}
                    className={cn(
                      "h-14 rounded-2xl flex items-center justify-center font-black text-sm transition-all border",
                      !date ? "opacity-0" : "hover:bg-[#22c55e]/10 border-white/5",
                      date?.toDateString() === diaSelecionado.toDateString()
                        ? "bg-[#22c55e] text-black shadow-[0_0_20px_rgba(34,197,94,0.4)] border-[#22c55e]"
                        : "text-white bg-white/5",
                    )}
                  >
                    {date?.getDate()}
                  </button>
                ))}
              </div>
            </Card>

            <div className="flex flex-col items-center gap-4 py-4">
              <p className="text-[10px] font-black uppercase text-gray-500 tracking-widest">Duração do Jogo</p>
              <div className="flex bg-white/5 p-1.5 rounded-2xl border border-white/10">
                {[30, 60, 90].map((min) => (
                  <button
                    key={min}
                    onClick={() => setDuracao(String(min))}
                    className={cn(
                      "px-8 py-3 rounded-xl text-[11px] font-black uppercase transition-all",
                      duracao === String(min) ? "bg-[#22c55e] text-black" : "text-gray-500 hover:text-white",
                    )}
                  >
                    {min} MIN
                  </button>
                ))}
              </div>
            </div>

            <ScrollArea className="h-[500px] pr-4">
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {listaSlotsAgendamento.map((slot: any, index) => {
                  const isLivre = slot.status === "livre";
                  const isPendente = slot.status === "pendente";
                  const isReservado = slot.status === "reservado";
                  const tipoReserva = slot.detalhes?.tipo;
                  const itensDoSlot = slot.detalhes ? itensReservaMap[slot.detalhes.id] || [] : [];

                  return (
                    <Dialog key={index}>
                      <DialogTrigger asChild>
                        <button
                          className={cn(
                            "p-5 rounded-[2rem] border-2 flex flex-col items-center justify-center gap-2 transition-all min-h-[120px] group",
                            isLivre
                              ? "border-[#22c55e]/20 bg-[#22c55e]/5 hover:border-[#22c55e]/60"
                              : isPendente
                                ? "border-yellow-500/20 bg-yellow-500/5"
                                : "border-red-500/20 bg-red-500/5",
                          )}
                        >
                          <span className="text-xs font-black italic">
                            {slot.inicio} — {slot.fim}
                          </span>
                          <Badge
                            className={cn(
                              "text-[8px] font-black border-none",
                              isLivre
                                ? "bg-[#22c55e]/20 text-[#22c55e]"
                                : isPendente
                                  ? "bg-yellow-500/20 text-yellow-400"
                                  : "bg-red-500/20 text-red-400",
                            )}
                          >
                            {isLivre ? "LIVRE" : isPendente ? "PENDENTE" : "RESERVADO"}
                          </Badge>
                          {isReservado && tipoReserva && (
                            <Badge
                              className={cn(
                                "text-[7px] font-black border-none",
                                tipoReserva === "pacote"
                                  ? "bg-purple-500/20 text-purple-400"
                                  : "bg-blue-500/20 text-blue-400",
                              )}
                            >
                              {tipoReserva === "pacote" ? "PACOTE" : "AVULSA"}
                            </Badge>
                          )}
                          {/* Mostrar consumo de produtos */}
                          {itensDoSlot.length > 0 && (
                            <div className="flex flex-col items-center gap-0.5">
                              <Badge className="text-[6px] font-black bg-orange-500/20 text-orange-400 border-none">
                                {itensDoSlot.length} {itensDoSlot.length === 1 ? "ITEM" : "ITENS"}
                              </Badge>
                            </div>
                          )}
                          {isLivre && (
                            <span className="text-[8px] font-bold text-gray-600 italic">
                              R$ {slot.valor.toFixed(2)}
                            </span>
                          )}
                          {!isLivre && slot.detalhes && (
                            <span className="text-[8px] font-bold text-gray-500">
                              {slot.detalhes.clientes?.nome || slot.detalhes.cliente_nome || ""}
                            </span>
                          )}
                        </button>
                      </DialogTrigger>
                      {isLivre ? (
                         <DialogContent className="bg-[#0c120f] border-white/10 text-white rounded-[2rem] max-w-md outline-none max-h-[90vh] overflow-y-auto overscroll-contain pb-8">
                           <DialogHeader>
                             <DialogTitle className="italic uppercase flex items-center gap-2 text-xl font-black">
                               <Plus className="text-[#22c55e]" size={20} /> NOVO JOGO - {slot.inicio}
                             </DialogTitle>
                           </DialogHeader>
                           <div className="space-y-4 pt-4 pb-4">
                            {/* Nome do cliente com autocomplete + cadastro */}
                            <div className="space-y-2 relative">
                              <div className="flex items-center justify-between">
                                <label className="text-[10px] font-black uppercase text-gray-500 italic tracking-widest">
                                  Atleta
                                </label>
                                <button
                                  type="button"
                                  onClick={() => setMostrarCadastroCliente(!mostrarCadastroCliente)}
                                  className="text-[9px] font-black uppercase text-[#22c55e] hover:underline flex items-center gap-1"
                                >
                                  <Plus size={12} /> {mostrarCadastroCliente ? "Fechar" : "Novo Cliente"}
                                </button>
                              </div>

                              {/* Cadastro inline de novo cliente */}
                              {mostrarCadastroCliente && (
                                <div className="bg-white/5 border border-[#22c55e]/20 rounded-xl p-4 space-y-3 animate-in slide-in-from-top">
                                  <p className="text-[9px] font-black uppercase text-[#22c55e]">
                                    Cadastrar Novo Cliente
                                  </p>
                                  <div className="grid grid-cols-2 gap-2">
                                    <Input
                                      placeholder="Nome *"
                                      value={novoClienteForm.nome}
                                      onChange={(e) => setNovoClienteForm((p) => ({ ...p, nome: e.target.value }))}
                                      className="bg-white/5 border-white/10 h-10 rounded-lg text-white text-xs"
                                    />
                                    <Input
                                      placeholder="Sobrenome"
                                      value={novoClienteForm.sobrenome}
                                      onChange={(e) => setNovoClienteForm((p) => ({ ...p, sobrenome: e.target.value }))}
                                      className="bg-white/5 border-white/10 h-10 rounded-lg text-white text-xs"
                                    />
                                  </div>
                                  <Input
                                    placeholder="Telefone (WhatsApp)"
                                    value={novoClienteForm.telefone}
                                    onChange={(e) => setNovoClienteForm((p) => ({ ...p, telefone: e.target.value }))}
                                    className="bg-white/5 border-white/10 h-10 rounded-lg text-white text-xs"
                                  />
                                  <Input
                                    placeholder="E-mail (opcional)"
                                    type="email"
                                    value={novoClienteForm.email}
                                    onChange={(e) => setNovoClienteForm((p) => ({ ...p, email: e.target.value }))}
                                    className="bg-white/5 border-white/10 h-10 rounded-lg text-white text-xs"
                                  />
                                  {/* Senha */}
                                  <div className="relative">
                                    <Input
                                      placeholder="Senha *"
                                      type={mostrarSenhaCadastro ? "text" : "password"}
                                      value={novoClienteForm.senha}
                                      onChange={(e) => setNovoClienteForm((p) => ({ ...p, senha: e.target.value }))}
                                      className="bg-white/5 border-white/10 h-10 rounded-lg text-white text-xs pr-10"
                                    />
                                    <button type="button" onClick={() => setMostrarSenhaCadastro(!mostrarSenhaCadastro)} className="absolute right-3 top-2.5 text-gray-500">
                                      {mostrarSenhaCadastro ? <EyeOff size={16} /> : <Eye size={16} />}
                                    </button>
                                  </div>
                                  <Input
                                    placeholder="Confirmar Senha *"
                                    type="password"
                                    value={novoClienteForm.confirmarSenha}
                                    onChange={(e) => setNovoClienteForm((p) => ({ ...p, confirmarSenha: e.target.value }))}
                                    className="bg-white/5 border-white/10 h-10 rounded-lg text-white text-xs"
                                  />
                                  {/* Regras de senha */}
                                  {novoClienteForm.senha && (
                                    <div className="bg-white/5 border border-white/10 p-3 rounded-xl space-y-1">
                                      <p className="text-[9px] text-gray-500 uppercase font-bold mb-1">Requisitos:</p>
                                      <div className="grid grid-cols-2 gap-1">
                                        {[
                                          { ok: novoClienteForm.senha.length >= 8, label: "8+ caracteres" },
                                          { ok: /[A-Z]/.test(novoClienteForm.senha), label: "Maiúscula" },
                                          { ok: /[a-z]/.test(novoClienteForm.senha), label: "Minúscula" },
                                          { ok: /[!@#$%^&*(),.?":{}|<>]/.test(novoClienteForm.senha), label: "Especial" },
                                          { ok: /\d/.test(novoClienteForm.senha), label: "Número" },
                                          { ok: novoClienteForm.senha === novoClienteForm.confirmarSenha && novoClienteForm.confirmarSenha.length > 0, label: "Senhas iguais" },
                                        ].map((rule, i) => (
                                          <div key={i} className="flex items-center gap-1 text-[9px]">
                                            {rule.ok ? <CheckCircle2 className="w-3 h-3 text-[#22c55e]" /> : <Circle className="w-3 h-3 text-gray-600" />}
                                            <span className={rule.ok ? "text-white" : "text-gray-500"}>{rule.label}</span>
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  )}
                                  <Button
                                    type="button"
                                    className="w-full bg-[#22c55e] text-black font-black uppercase text-xs h-10 rounded-lg"
                                    onClick={async () => {
                                      const resultado = await handleCadastrarCliente();
                                      if (resultado) {
                                        const tel = resultado.telefone?.replace(/\D/g, "");
                                        if (tel) {
                                          const msg =
                                            `*ARENA CEDRO - CADASTRO REALIZADO* ⚽%0A%0A` +
                                            `Olá *${resultado.nome}*!%0A%0A` +
                                            `Seu cadastro foi criado com sucesso.%0A%0A` +
                                            `📧 *Usuário:* ${resultado.email || resultado.telefone}%0A` +
                                            `🔑 *Senha:* ${resultado.senha}%0A%0A` +
                                            `Acesse: ${window.location.origin}/login%0A%0A` +
                                            `Não compartilhe sua senha com ninguém!`;
                                          window.open(`https://wa.me/55${tel}?text=${msg}`, "_blank");
                                        }
                                        setNovoClienteForm({ nome: "", sobrenome: "", telefone: "", email: "", senha: "", confirmarSenha: "" });
                                      }
                                    }}
                                  >
                                    Cadastrar
                                  </Button>
                                </div>
                              )}

                              {/* Campo de busca/autocomplete */}
                              {!mostrarCadastroCliente && (
                                <div className="relative">
                                  <Input
                                    placeholder="Buscar ou digitar nome do atleta"
                                    value={clienteNomeBusca}
                                    onChange={(e) => {
                                      setClienteNomeBusca(e.target.value);
                                      setMostrarSugestoes(true);
                                      setClienteSelecionadoId(null);
                                    }}
                                    onFocus={() => clienteNomeBusca.trim() && setMostrarSugestoes(true)}
                                    onBlur={() => setTimeout(() => setMostrarSugestoes(false), 200)}
                                    className="bg-white/5 border-white/10 h-14 rounded-xl text-white"
                                    id={`atleta-${slot.inicio}`}
                                  />
                                  {mostrarSugestoes && clientesFiltrados.length > 0 && (
                                    <div className="absolute top-full left-0 right-0 z-50 mt-1 bg-[#0c120f] border border-white/10 rounded-xl shadow-2xl max-h-48 overflow-y-auto">
                                      {clientesFiltrados.map((c) => (
                                        <button
                                          key={c.id}
                                          type="button"
                                          className="w-full text-left px-4 py-3 hover:bg-[#22c55e]/10 transition-colors flex items-center justify-between border-b border-white/5 last:border-0"
                                          onMouseDown={(e) => {
                                            e.preventDefault();
                                            setClienteNomeBusca(c.nome);
                                            setClienteSelecionadoId(c.id);
                                            setMostrarSugestoes(false);
                                          }}
                                        >
                                          <div className="flex items-center gap-2">
                                            <Users size={14} className="text-[#22c55e]" />
                                            <span className="text-white text-sm font-bold">{c.nome}</span>
                                          </div>
                                          <div className="flex items-center gap-2">
                                            {c.isVip && (
                                              <Badge className="bg-[#22c55e] text-black text-[7px] font-black">
                                                VIP
                                              </Badge>
                                            )}
                                            <span className="text-[9px] text-gray-500">
                                              {c.reservas_concluidas || 0} jogos
                                            </span>
                                          </div>
                                        </button>
                                      ))}
                                    </div>
                                  )}
                                  {clienteSelecionadoId && (
                                    <p className="text-[9px] text-[#22c55e] font-bold mt-1">
                                      ✓ Cliente vinculado ao cadastro
                                    </p>
                                  )}
                                </div>
                              )}
                            </div>

                            {/* Tipo de Reserva */}
                            <div className="space-y-2">
                              <label className="text-[10px] font-black uppercase text-gray-500 italic tracking-widest">
                                Tipo de Agendamento
                              </label>
                              <div className="grid grid-cols-2 gap-2 bg-black/40 p-1 rounded-2xl border border-white/5">
                                <button
                                  type="button"
                                  onClick={() => setTipoReservaAtendente("avulsa")}
                                  className={cn(
                                    "py-3 rounded-xl text-[10px] font-black uppercase transition-all flex items-center justify-center gap-2",
                                    tipoReservaAtendente === "avulsa"
                                      ? "bg-[#22c55e] text-black shadow-lg"
                                      : "text-gray-500 hover:text-white",
                                  )}
                                >
                                  ⚽ Avulsa
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setTipoReservaAtendente("pacote")}
                                  className={cn(
                                    "py-3 rounded-xl text-[10px] font-black uppercase transition-all flex items-center justify-center gap-2",
                                    tipoReservaAtendente === "pacote"
                                      ? "bg-[#22c55e] text-black shadow-lg"
                                      : "text-gray-500 hover:text-white",
                                  )}
                                >
                                  📦 Pacote 4 Jogos
                                </button>
                              </div>
                              {tipoReservaAtendente === "pacote" && (
                                <div className="bg-[#22c55e]/10 border border-[#22c55e]/20 p-3 rounded-xl">
                                  <p className="text-[9px] text-[#22c55e] font-black uppercase italic leading-tight">
                                    ✨ Pacote 4 jogos: desconto de R$10 por jogo (R$40 total). Pagamento antes do jogo PIX
                                    ou dinheiro.
                                  </p>
                                </div>
                              )}
                            </div>

                            {/* Duração */}
                            <div>
                              <label className="text-[10px] font-bold uppercase text-gray-400">Duração</label>
                              <div className="h-14 flex items-center justify-center bg-white/5 border border-white/10 rounded-xl text-sm font-black text-[#22c55e]">
                                {duracao} MIN
                              </div>
                            </div>

                            {/* Resumo de valores */}
                            {(() => {
                              const valorReserva = slot.valor;
                              const qtdJogos = tipoReservaAtendente === "pacote" ? 4 : 1;
                              const valorBase = tipoReservaAtendente === "pacote" ? valorReserva * 4 : valorReserva;
                              // Desconto do pacote SOMENTE para PIX/Dinheiro (pagamento antecipado).
                              // "Antes do jogo" e "Fidelidade" NÃO recebem desconto.
                              const aplicaDescPacote =
                                tipoReservaAtendente === "pacote" &&
                                (metodoPgto === "pix" || metodoPgto === "dinheiro");
                              const descontoAtual = aplicaDescPacote ? 40 : 0;
                              const totalComProdutos = valorBase + totalCarrinho;
                              return (
                                <div className="bg-white/5 rounded-2xl p-4 border border-white/5 space-y-2">
                                  <div className="flex justify-between text-sm">
                                    <span className="text-gray-400">
                                      {tipoReservaAtendente === "pacote"
                                        ? `Quadra (${qtdJogos}x R$${valorReserva.toFixed(0)})`
                                        : `Quadra (${slot.inicio})`}
                                      :
                                    </span>
                                    <span className="text-white font-bold">R$ {valorBase.toFixed(2)}</span>
                                  </div>
                                  {totalCarrinho > 0 && (
                                    <div className="flex justify-between text-sm">
                                      <span className="text-gray-400">Produtos:</span>
                                      <span className="text-white font-bold">R$ {totalCarrinho.toFixed(2)}</span>
                                    </div>
                                  )}
                                  {aplicaDescPacote && (
                                    <div className="flex justify-between text-sm items-center">
                                      <span className="flex items-center gap-1 text-[#22c55e] font-bold">
                                        🏷️ Desconto Pacote (R$10 x 4):
                                      </span>
                                      <span className="font-black text-[#22c55e]">- R$ {descontoAtual.toFixed(2)}</span>
                                    </div>
                                  )}
                                  {tipoReservaAtendente === "pacote" && metodoPgto === "antecipado" && (
                                    <div className="text-[10px] text-yellow-400/90 font-bold uppercase italic bg-yellow-500/10 border border-yellow-500/20 rounded-lg px-2 py-1.5 leading-tight">
                                      ⚠️ Pagamento na hora do jogo: valor cheio do pacote, sem desconto.
                                    </div>
                                  )}
                                  <div className="border-t border-white/10 pt-2 flex justify-between font-black text-lg italic">
                                    <span className="text-gray-400">Total:</span>
                                    <span className="text-[#22c55e]">R$ {(totalComProdutos - descontoAtual).toFixed(2)}</span>
                                  </div>
                                </div>
                              );
                            })()}

                            {/* Método de Pagamento */}
                            {(() => {
                              const clienteSel = clientes.find((c: any) => c.id === clienteSelecionadoId);
                              const jogosCli = clienteSel?.reservas_concluidas || 0;
                              const fidelOk = !!clienteSelecionadoId && jogosCli >= 10;
                              return (
                                <>
                                  {clienteSelecionadoId && (
                                    <div className={cn(
                                      "flex items-center justify-between px-3 py-2 rounded-xl text-[10px] font-bold uppercase",
                                      fidelOk ? "bg-[#22c55e]/10 border border-[#22c55e]/30 text-[#22c55e]" : "bg-white/5 border border-white/5 text-gray-400"
                                    )}>
                                      <span>⚽ Fidelidade do cliente</span>
                                      <span className="font-black">{jogosCli}/10 {fidelOk && "— Cortesia disponível!"}</span>
                                    </div>
                                  )}
                                  <RadioGroup
                                    value={metodoPgto}
                                    onValueChange={(v) => setMetodoPgto(v as "pix" | "dinheiro" | "antecipado" | "fidelidade")}
                                    className="grid grid-cols-2 md:grid-cols-4 gap-2"
                                  >
                              <div
                                className={cn(
                                  "flex flex-col items-center justify-center p-3 rounded-2xl border-2 cursor-pointer transition-all gap-2",
                                  metodoPgto === "pix" ? "border-[#22c55e] bg-[#22c55e]/10" : "border-white/5",
                                )}
                              >
                                <RadioGroupItem value="pix" id={`pix-${slot.inicio}`} className="sr-only" />
                                <Label
                                  htmlFor={`pix-${slot.inicio}`}
                                  className="flex flex-col items-center gap-2 font-black text-[10px] uppercase cursor-pointer"
                                >
                                  <CreditCard
                                    size={18}
                                    className={metodoPgto === "pix" ? "text-[#22c55e]" : "text-gray-600"}
                                  />{" "}
                                  PIX
                                </Label>
                              </div>
                              <div
                                className={cn(
                                  "flex flex-col items-center justify-center p-3 rounded-2xl border-2 cursor-pointer transition-all gap-2",
                                  metodoPgto === "dinheiro" ? "border-[#22c55e] bg-[#22c55e]/10" : "border-white/5",
                                )}
                              >
                                <RadioGroupItem value="dinheiro" id={`dinheiro-${slot.inicio}`} className="sr-only" />
                                <Label
                                  htmlFor={`dinheiro-${slot.inicio}`}
                                  className="flex flex-col items-center gap-2 font-black text-[10px] uppercase cursor-pointer"
                                >
                                  <Banknote
                                    size={18}
                                    className={metodoPgto === "dinheiro" ? "text-[#22c55e]" : "text-gray-600"}
                                  />{" "}
                                  DINHEIRO
                                </Label>
                              </div>
                              <div
                                className={cn(
                                  "flex flex-col items-center justify-center p-3 rounded-2xl border-2 cursor-pointer transition-all gap-2",
                                  metodoPgto === "antecipado" ? "border-[#22c55e] bg-[#22c55e]/10" : "border-white/5",
                                )}
                              >
                                <RadioGroupItem
                                  value="antecipado"
                                  id={`antecipado-${slot.inicio}`}
                                  className="sr-only"
                                />
                                <Label
                                  htmlFor={`antecipado-${slot.inicio}`}
                                  className="flex flex-col items-center gap-2 font-black text-[10px] uppercase cursor-pointer"
                                >
                                  <Clock
                                    size={18}
                                    className={metodoPgto === "antecipado" ? "text-[#22c55e]" : "text-gray-600"}
                                  />{" "}
                                  ANTES DO JOGO
                                </Label>
                              </div>
                              <div
                                className={cn(
                                  "flex flex-col items-center justify-center p-3 rounded-2xl border-2 transition-all gap-2",
                                  !fidelOk && "opacity-40 cursor-not-allowed pointer-events-none",
                                  fidelOk && "cursor-pointer",
                                  metodoPgto === "fidelidade" ? "border-[#22c55e] bg-[#22c55e]/10" : "border-white/5",
                                )}
                              >
                                <RadioGroupItem
                                  value="fidelidade"
                                  id={`fidelidade-${slot.inicio}`}
                                  disabled={!fidelOk}
                                  className="sr-only"
                                />
                                <Label
                                  htmlFor={`fidelidade-${slot.inicio}`}
                                  className={cn("flex flex-col items-center gap-2 font-black text-[10px] uppercase", fidelOk ? "cursor-pointer" : "cursor-not-allowed")}
                                >
                                  <span className="text-lg leading-none">⚽</span>
                                  FIDELIDADE
                                </Label>
                              </div>
                                  </RadioGroup>
                                </>
                              );
                            })()}

                            {/* PIX Section - mostra PixPaymentSection com opções livre/integral */}
                            {metodoPgto === "pix" && reservaCriada && reservaIdAtual && (
                              <PixPaymentSection
                                valorTotal={(() => {
                                  const valorReserva = slot.valor;
                                  const valorBase = tipoReservaAtendente === "pacote" ? valorReserva * 4 : valorReserva;
                                  return valorBase + totalCarrinho;
                                })()}
                                desconto={tipoReservaAtendente === "pacote" ? 40 : 10}
                                tipoReserva={tipoReservaAtendente === "pacote" ? "pacote" : "avulsa"}
                                pixChaveEstatica={pixChaveEstatica}
                                pixData={pixData}
                                isCarregando={isCarregandoPix}
                                onGerarPixIntegral={handleGerarPixIntegral}
                                onGerarPixLivre={handleGerarPixLivre}
                                onTimeout={handlePixTimeout}
                                onConfirmarPagamento={handlePixConfirmadoAtendente}
                                timeoutMinutos={8}
                                quantidadeJogos={tipoReservaAtendente === "pacote" ? 4 : 1}
                              />
                            )}

                            {/* Dinheiro = apenas agendar */}
                            {metodoPgto === "dinheiro" && reservaCriada && (
                              <div className="bg-black/40 p-5 rounded-[2rem] border border-white/5 text-center space-y-2">
                                <p className="text-xs font-black uppercase italic text-[#22c55e]">
                                  ✅ Reserva Agendada!
                                </p>
                                <p className="text-[10px] text-gray-400 font-bold uppercase">
                                  Pagamento será realizado no caixa da arena no dia da reserva.
                                </p>
                                <p className="text-lg font-black text-white">
                                  Valor: R${" "}
                                  {(() => {
                                    const valorReserva = slot.valor;
                                    const valorBase =
                                      tipoReservaAtendente === "pacote" ? valorReserva * 4 : valorReserva;
                                    return (valorBase + totalCarrinho).toFixed(2);
                                  })()}
                                </p>
                                <p className="text-[9px] text-yellow-400 font-bold">
                                  ⚠️ Fidelidade será contada após pagamento completo.
                                </p>
                              </div>
                            )}

                            {/* Antecipado = agendar com pagamento antes do jogo */}
                            {metodoPgto === "antecipado" && reservaCriada && (
                              <div className="bg-black/40 p-5 rounded-[2rem] border border-orange-500/20 text-center space-y-2">
                                <p className="text-xs font-black uppercase italic text-orange-400">
                                  ⏳ Reserva Agendada — Pagamento Antes do Jogo
                                </p>
                                <p className="text-[10px] text-gray-400 font-bold uppercase">
                                  O pagamento será cobrado antes do início do jogo no dia da reserva.
                                </p>
                                <p className="text-lg font-black text-white">
                                  Valor: R${" "}
                                  {(() => {
                                    const valorReserva = slot.valor;
                                    const valorBase =
                                      tipoReservaAtendente === "pacote" ? valorReserva * 4 : valorReserva;
                                    return (valorBase + totalCarrinho).toFixed(2);
                                  })()}
                                </p>
                                <p className="text-[9px] text-yellow-400 font-bold">
                                  ⚠️ O cliente deverá pagar antes de entrar na quadra.
                                </p>
                              </div>
                            )}

                            {/* Cartão Fidelidade = cortesia, reserva criada já paga */}
                            {metodoPgto === "fidelidade" && reservaCriada && (
                              <div className="bg-black/40 p-5 rounded-[2rem] border border-[#22c55e]/30 text-center space-y-2">
                                <p className="text-xs font-black uppercase italic text-[#22c55e]">
                                  ⚽ CORTESIA APLICADA — RESERVA GRÁTIS!
                                </p>
                                <p className="text-[10px] text-gray-400 font-bold uppercase">
                                  Cartão fidelidade resgatado. Contador de jogos foi reduzido em 10.
                                </p>
                                <p className="text-lg font-black text-[#22c55e]">Valor pago: R$ 0,00</p>
                              </div>
                            )}

                            {/* Produtos / Consumo */}
                            <div className="space-y-2">
                              <label className="text-[10px] font-bold uppercase text-gray-400">
                                Consumo (Venda / Aluguel)
                              </label>
                              <div className="grid grid-cols-2 gap-2 max-h-40 overflow-y-auto overscroll-contain">
                                {produtos
                                  .filter((p) => p.estoque > 0)
                                  .map((p) => {
                                    const precoExibido =
                                      p.tipo === "aluguel" ? p.preco_aluguel || p.preco : p.preco_venda || p.preco;
                                    return (
                                      <button
                                        key={p.id}
                                        onClick={() => adicionarAoCarrinho({ ...p, preco: precoExibido })}
                                        className="flex flex-col items-start p-2.5 rounded-xl bg-white/5 border border-white/5 hover:border-[#22c55e]/50 text-[9px] font-black uppercase transition-all"
                                      >
                                        <span className="text-white">{p.nome}</span>
                                        <div className="flex gap-2 mt-0.5">
                                          {p.preco_venda && p.preco_venda > 0 && (
                                            <span className="text-[#22c55e]">
                                              V: R${Number(p.preco_venda).toFixed(0)}
                                            </span>
                                          )}
                                          {p.preco_aluguel && p.preco_aluguel > 0 && (
                                            <span className="text-purple-400">
                                              A: R${Number(p.preco_aluguel).toFixed(0)}
                                            </span>
                                          )}
                                        </div>
                                        <Badge className="text-[6px] mt-1 bg-white/5 border-none">{p.tipo}</Badge>
                                      </button>
                                    );
                                  })}
                              </div>
                              {/* Itens no carrinho */}
                              {itensCarrinho.length > 0 && (
                                <div className="space-y-1 mt-2">
                                  <p className="text-[8px] font-black text-gray-500 uppercase">No carrinho:</p>
                                  {itensCarrinho.map((item, idx) => (
                                    <div
                                      key={item.idUnico}
                                      className="flex justify-between items-center bg-white/5 px-3 py-1.5 rounded-lg text-[9px]"
                                    >
                                      <span className="text-white font-bold">{item.nome}</span>
                                      <div className="flex items-center gap-2">
                                        <span className="text-[#22c55e] font-black">R$ {item.preco.toFixed(2)}</span>
                                        <button
                                          onClick={() => removerDoCarrinho(item.idUnico)}
                                          className="text-red-400 hover:text-red-300"
                                        >
                                          <Trash2 size={12} />
                                        </button>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>

                            {!reservaCriada && (
                              <Button
                                disabled={loading || isCarregandoPix}
                                className="w-full bg-[#22c55e] hover:bg-[#1ba850] text-black font-black uppercase h-16 rounded-2xl"
                                onClick={async () => {
                                  const nome =
                                    clienteNomeBusca.trim() ||
                                    (document.getElementById(`atleta-${slot.inicio}`) as HTMLInputElement)?.value;
                                  const hora = parseInt(slot.inicio.split(":")[0]);
                                  await handleAgendar(
                                    slot,
                                    nome,
                                    hora >= 18 ? 2 : 1,
                                    clienteSelecionadoId || undefined,
                                  );

                                  // Confirmação via WhatsApp (cliente + arena)
                                  const cli = clienteSelecionadoId
                                    ? clientes.find((c) => c.id === clienteSelecionadoId)
                                    : undefined;
                                  const valorReserva = slot.valor;
                                  const valorBase =
                                    tipoReservaAtendente === "pacote" ? valorReserva * 4 : valorReserva;
                                  enviarConfirmacoesReserva({
                                    clienteNome: cli?.nome || nome || "Não informado",
                                    clienteTelefone: cli?.telefone,
                                    data: diaSelecionado.toLocaleDateString("pt-BR"),
                                    horario: slot.inicio,
                                    horarioFim: slot.fim,
                                    tipo: tipoReservaAtendente === "pacote" ? "Pacote 4 jogos" : "Avulsa",
                                    valorTotal: valorBase + totalCarrinho,
                                    formaPagamento:
                                      metodoPgto === "antecipado"
                                        ? "Antes do jogo"
                                        : metodoPgto === "pix"
                                          ? "PIX"
                                          : metodoPgto === "dinheiro"
                                            ? "Dinheiro"
                                            : metodoPgto,
                                    itens: itensCarrinho.map((i: any) => ({
                                      nome: i.nome,
                                      quantidade: 1,
                                      tipo: i.tipo,
                                    })),
                                  });

                                }}
                              >
                                {loading ? "Processando..." : "Fazer Reserva"}
                              </Button>
                            )}
                          </div>
                        </DialogContent>
                      ) : (
                        /* Slot ocupado - mostrar detalhes com consumo */
                        <DialogContent className="bg-[#0c120f] border-white/10 text-white rounded-[2rem] max-w-md outline-none">
                          <DialogHeader>
                            <DialogTitle className="italic uppercase flex items-center gap-2 text-lg font-black">
                              📋 Detalhes - {slot.inicio}
                            </DialogTitle>
                          </DialogHeader>
                          <div className="space-y-4 pt-2">
                            <div className="bg-white/5 p-4 rounded-xl border border-white/5 space-y-2">
                              <div className="flex justify-between text-sm">
                                <span className="text-gray-400">Atleta:</span>
                                <span className="text-white font-black">
                                  {slot.detalhes?.clientes?.nome || slot.detalhes?.cliente_nome || "-"}
                                </span>
                              </div>
                              <div className="flex justify-between text-sm">
                                <span className="text-gray-400">Tipo:</span>
                                <Badge
                                  className={cn(
                                    "text-[8px] font-black border-none",
                                    slot.detalhes?.tipo === "pacote"
                                      ? "bg-purple-500/20 text-purple-400"
                                      : "bg-blue-500/20 text-blue-400",
                                  )}
                                >
                                  {slot.detalhes?.tipo === "pacote" ? "PACOTE" : "AVULSA"}
                                </Badge>
                              </div>
                              <div className="flex justify-between text-sm">
                                <span className="text-gray-400">Valor:</span>
                                <span className="text-[#22c55e] font-black">
                                  R$ {Number(slot.detalhes?.valor_total || 0).toFixed(2)}
                                </span>
                              </div>
                              <div className="flex justify-between text-sm">
                                <span className="text-gray-400">Status:</span>
                                <Badge
                                  className={cn(
                                    "text-[8px] font-black border-none",
                                    slot.detalhes?.pago
                                      ? "bg-[#22c55e]/20 text-[#22c55e]"
                                      : "bg-yellow-500/20 text-yellow-400",
                                  )}
                                >
                                  {slot.detalhes?.pago ? "PAGO" : "PENDENTE"}
                                </Badge>
                              </div>
                            </div>
                            {/* Consumo / Produtos */}
                            {itensDoSlot.length > 0 && (
                              <div className="bg-orange-500/5 border border-orange-500/20 p-4 rounded-xl space-y-2">
                                <p className="text-[10px] font-black uppercase text-orange-400">🛒 Consumo</p>
                                {itensDoSlot.map((it: any) => (
                                  <div key={it.id} className="flex justify-between text-xs">
                                    <span className="text-white">
                                      {it.produtos?.nome || `Produto #${it.produto_id}`}
                                    </span>
                                    <div className="flex gap-2">
                                      <Badge className="text-[7px] bg-white/5 border-none">{it.tipo}</Badge>
                                      <span className="text-[#22c55e] font-black">
                                        R$ {Number(it.subtotal || it.preco_unitario || 0).toFixed(2)}
                                      </span>
                                    </div>
                                  </div>
                                ))}
                                <div className="border-t border-orange-500/20 pt-1 flex justify-between text-xs font-black">
                                  <span className="text-orange-400">Total consumo:</span>
                                  <span className="text-orange-300">
                                    R${" "}
                                    {itensDoSlot
                                      .reduce(
                                        (a: number, it: any) => a + Number(it.subtotal || it.preco_unitario || 0),
                                        0,
                                      )
                                      .toFixed(2)}
                                  </span>
                                </div>
                              </div>
                            )}
                            {/* Ações */}
                            <div className="flex gap-2">
                              <Button
                                variant="outline"
                                size="sm"
                                className="flex-1 border-blue-500/20 text-blue-400 rounded-xl text-[9px]"
                                onClick={() => {
                                  setRemarcarReserva(slot.detalhes);
                                  setRemarcarData("");
                                  setRemarcarModal(true);
                                }}
                              >
                                <RefreshCcw size={12} className="mr-1" /> Remarcar
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                className="flex-1 border-red-500/20 text-red-400 rounded-xl text-[9px]"
                                onClick={async () => {
                                  if (!confirm("Cancelar esta reserva?")) return;
                                  await supabase
                                    .from("reservas")
                                    .update({ status: "cancelada" })
                                    .eq("id", slot.detalhes.id);
                                  toast({ title: "Reserva cancelada." });
                                  carregarReservasFinancas();
                                }}
                              >
                                <XCircle size={12} className="mr-1" /> Cancelar
                              </Button>
                            </div>
                          </div>
                        </DialogContent>
                      )}
                    </Dialog>
                  );
                })}
              </div>
            </ScrollArea>
          </TabsContent>

          {/* PRODUTOS */}
          <TabsContent value="produtos">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* GRID DE PRODUTOS */}
              <Card className="bg-[#0c120f] border-white/5 p-6 rounded-[2.5rem] lg:col-span-2">
                <h3 className="text-xl font-black italic uppercase flex items-center gap-2 text-white mb-6">
                  <Package className="text-[#22c55e]" /> Produtos / Estoque
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                  {produtos.map((item) => {
                    const podeVender = (item.tipo === "venda" || item.tipo === "ambos") && Number(item.preco_venda || 0) > 0;
                    const podeAlugar = (item.tipo === "aluguel" || item.tipo === "ambos") && Number(item.preco_aluguel || 0) > 0;
                    return (
                      <div
                        key={item.id}
                        className={cn(
                          "p-5 bg-white/5 border rounded-[2rem] flex flex-col justify-between transition-all",
                          item.estoque <= 5 ? "border-red-500/30 bg-red-500/5" : "border-white/10",
                        )}
                      >
                        <div>
                          <Badge
                            className={cn(
                              "text-[9px] font-black uppercase",
                              item.tipo === "venda"
                                ? "bg-blue-500/20 text-blue-400"
                                : item.tipo === "ambos"
                                ? "bg-[#22c55e]/20 text-[#22c55e]"
                                : "bg-purple-500/20 text-purple-400",
                            )}
                          >
                            {item.tipo}
                          </Badge>
                          <p className="font-black italic uppercase text-white text-lg mt-3">{item.nome}</p>
                          <div className="mt-2 space-y-1">
                            {podeVender && (
                              <p className="text-[#22c55e] font-black text-sm">
                                Venda: R$ {Number(item.preco_venda).toFixed(2)}
                              </p>
                            )}
                            {podeAlugar && (
                              <p className="text-purple-400 font-black text-sm">
                                Aluguel: R$ {Number(item.preco_aluguel).toFixed(2)}
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="mt-4 space-y-2">
                          <div className="flex justify-between items-center px-1">
                            <span className="text-[10px] font-bold text-gray-500 uppercase">Disponível</span>
                            <span className={cn("text-sm font-black", item.estoque <= 5 ? "text-red-500" : "text-white")}>
                              {item.estoque} UN
                            </span>
                          </div>
                          {item.estoque === 0 ? (
                            <Button disabled className="w-full h-10 rounded-xl font-black uppercase text-xs bg-white/5 text-gray-600">
                              Esgotado
                            </Button>
                          ) : (
                            <div className="flex gap-2">
                              {podeVender && (
                                <Button
                                  className="flex-1 h-10 rounded-xl font-black uppercase text-[10px] bg-[#22c55e]/15 text-[#22c55e] hover:bg-[#22c55e] hover:text-black"
                                  onClick={() => adicionarVendaDireta(item, "venda")}
                                >
                                  + Vender
                                </Button>
                              )}
                              {podeAlugar && (
                                <Button
                                  className="flex-1 h-10 rounded-xl font-black uppercase text-[10px] bg-purple-500/15 text-purple-300 hover:bg-purple-500 hover:text-white"
                                  onClick={() => adicionarVendaDireta(item, "aluguel")}
                                >
                                  + Alugar
                                </Button>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Card>

              {/* CARRINHO LATERAL */}
              <Card className="bg-[#0c120f] border-white/5 rounded-[2.5rem] p-6 h-fit lg:sticky lg:top-4">
                <h3 className="text-xl font-black italic uppercase flex items-center gap-2 text-white mb-4">
                  <ShoppingBag className="text-[#22c55e]" /> Carrinho
                  {vendaDiretaCarrinho.length > 0 && (
                    <Badge className="bg-[#22c55e] text-black text-[10px]">{vendaDiretaCarrinho.length}</Badge>
                  )}
                </h3>

                <div className="mb-4">
                  <Label className="text-[10px] uppercase font-black text-gray-400">Cliente (opcional)</Label>
                  <Input
                    placeholder="Nome do cliente ou 'Balcão'"
                    value={vendaDiretaClienteNome}
                    onChange={(e) => setVendaDiretaClienteNome(e.target.value)}
                    className="bg-white/5 border-white/10 text-white mt-1"
                  />
                </div>

                {vendaDiretaCarrinho.length === 0 ? (
                  <p className="text-center text-gray-500 text-xs py-8">
                    Adicione produtos clicando em <span className="text-[#22c55e] font-black">+ Vender</span> ou{" "}
                    <span className="text-purple-300 font-black">+ Alugar</span>.
                  </p>
                ) : (
                  <ScrollArea className="max-h-[340px] pr-2">
                    <ul className="space-y-2">
                      {vendaDiretaCarrinho.map((it) => (
                        <li
                          key={it.idUnico}
                          className="bg-white/5 border border-white/10 rounded-xl p-3 flex flex-col gap-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-black text-white truncate">{it.nome}</p>
                              <Badge
                                className={cn(
                                  "text-[8px] font-black mt-1",
                                  it.modo === "venda"
                                    ? "bg-[#22c55e]/20 text-[#22c55e]"
                                    : "bg-purple-500/20 text-purple-300",
                                )}
                              >
                                {it.modo === "venda" ? "VENDA" : "ALUGUEL"}
                              </Badge>
                            </div>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7 text-red-400 hover:bg-red-500/10 hover:text-red-300"
                              onClick={() => removerVendaDireta(it.idUnico)}
                              title="Remover"
                            >
                              <Trash2 size={14} />
                            </Button>
                          </div>
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-1">
                              <Button
                                size="icon"
                                variant="outline"
                                className="h-7 w-7 border-white/10 bg-white/5 text-white hover:bg-white/10"
                                onClick={() => ajustarQtdVendaDireta(it.idUnico, -1)}
                              >
                                −
                              </Button>
                              <span className="text-sm font-black text-white w-6 text-center">{it.quantidade}</span>
                              <Button
                                size="icon"
                                variant="outline"
                                className="h-7 w-7 border-white/10 bg-white/5 text-white hover:bg-white/10"
                                onClick={() => ajustarQtdVendaDireta(it.idUnico, 1)}
                              >
                                +
                              </Button>
                            </div>
                            <p className="text-sm font-black text-[#22c55e]">
                              R$ {(it.preco_unitario * it.quantidade).toFixed(2)}
                            </p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </ScrollArea>
                )}

                <div className="mt-4 pt-4 border-t border-white/10 space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-xs uppercase font-black text-gray-400">Total</span>
                    <span className="text-2xl font-black text-[#22c55e]">R$ {totalVendaDireta.toFixed(2)}</span>
                  </div>
                  <Button
                    disabled={vendaDiretaCarrinho.length === 0 || finalizandoVendaDireta}
                    className="w-full h-12 rounded-xl font-black uppercase text-xs bg-[#22c55e] text-black hover:bg-[#16a34a]"
                    onClick={finalizarVendaDireta}
                  >
                    {finalizandoVendaDireta ? "Processando..." : "🛒 Finalizar — Ir p/ Financeiro"}
                  </Button>
                  {vendaDiretaCarrinho.length > 0 && (
                    <Button
                      variant="ghost"
                      className="w-full h-9 text-[10px] uppercase font-bold text-gray-400 hover:text-red-400 hover:bg-red-500/10"
                      onClick={() => setVendaDiretaCarrinho([])}
                    >
                      <Trash2 size={12} className="mr-1" /> Esvaziar carrinho
                    </Button>
                  )}
                </div>
                <p className="text-[9px] text-gray-500 text-center mt-3">
                  ℹ️ A venda gerará uma entrada no <b>Financeiro</b> para baixa do pagamento. Aluguéis precisarão ser devolvidos depois.
                </p>
              </Card>
            </div>
          </TabsContent>

          {/* CLIENTES com cores/fidelidade */}
          <TabsContent value="clientes">
            <Card className="bg-[#0c120f] border-white/5 p-8 rounded-[2.5rem]">
              <div className="flex justify-between items-center gap-4 mb-8">
                <h3 className="text-2xl font-black italic uppercase text-white">Gestão de Atletas</h3>
                <div className="relative w-64">
                  <Search className="absolute left-3 top-2.5 text-gray-500" size={18} />
                  <input
                    placeholder="Buscar..."
                    className="w-full pl-10 pr-4 py-2 bg-white/5 border border-white/10 rounded-xl text-white outline-none"
                    onChange={(e) => setFiltroNome(e.target.value)}
                  />
                </div>
              </div>
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                {clientes
                  .filter((c) => c.nome.toLowerCase().includes(filtroNome.toLowerCase()))
                  .map((c: any) => {
                    const total = Number(c.reservas_concluidas || 0);
                    const { filled: progresso, ready: temPremio, surplus: excedente } = getFidelityState(total);
                    const reservasCliente = listaReservas.filter(
                      (r) => r.clientes?.nome?.toLowerCase() === c.nome.toLowerCase(),
                    );
                    // Horário preferencial (mais frequente)
                    const horariosContagem: Record<string, number> = {};
                    reservasCliente.forEach((r) => {
                      const h = r.horario_inicio?.slice(0, 5);
                      if (h) horariosContagem[h] = (horariosContagem[h] || 0) + 1;
                    });
                    const horarioPreferido = Object.entries(horariosContagem).sort(
                      (a, b) => b[1] - a[1],
                    )[0];
                    const horaPref = horarioPreferido?.[0];
                    const horaPrefQt = horarioPreferido?.[1] || 0;
                    const isPrefNoturno = horaPref ? parseInt(horaPref) >= 18 : false;
                    const temPendente = reservasCliente.some((r) => !r.pago && r.status !== "cancelada");
                    const temAtrasada = reservasCliente.some(
                      (r) => !r.pago && r.status !== "cancelada" && new Date(r.data_reserva + "T00:00:00") < new Date(),
                    );
                    const statusColor = temAtrasada
                      ? "border-red-500/40 bg-red-500/5"
                      : temPendente
                        ? "border-yellow-500/40 bg-yellow-500/5"
                        : "border-[#22c55e]/20 bg-[#22c55e]/5";
                    const statusBadge = temAtrasada
                      ? { text: "EM ATRASO", cls: "bg-red-500/20 text-red-400" }
                      : temPendente
                        ? { text: "PENDENTE", cls: "bg-yellow-500/20 text-yellow-400" }
                        : { text: "EM DIA", cls: "bg-[#22c55e]/20 text-[#22c55e]" };
                    return (
                      <div key={c.id} className={cn("p-6 rounded-[2rem] border-2 transition-all", statusColor)}>
                        <div className="flex justify-between items-start mb-4">
                          <div className="flex items-center gap-3">
                            <div
                              className={cn(
                                "p-3 rounded-full border",
                                temAtrasada
                                  ? "bg-red-500/10 border-red-500/20 text-red-400"
                                  : temPendente
                                    ? "bg-yellow-500/10 border-yellow-500/20 text-yellow-400"
                                    : "bg-[#22c55e]/10 border-[#22c55e]/20 text-[#22c55e]",
                              )}
                            >
                              <Users size={20} />
                            </div>
                            <div>
                              <p className="font-black uppercase italic text-white">{c.nome}</p>
                              <p className="text-[10px] text-gray-500 font-bold">{c.telefone}</p>
                            </div>
                          </div>
                          <div className="flex flex-col items-end gap-1">
                            {c.isVip && <Badge className="bg-[#22c55e] text-black font-black text-[9px]">VIP</Badge>}
                            <Badge className={cn("text-[8px] font-black border-none", statusBadge.cls)}>
                              {statusBadge.text}
                            </Badge>
                          </div>
                        </div>
                        <div className="mb-4 space-y-2">
                          <div className="flex justify-between items-end">
                            <p className="text-[9px] font-black text-gray-500 uppercase">Fidelidade</p>
                            <p
                              className={`text-xs font-black ${temPremio ? "text-yellow-500 animate-pulse" : "text-white"}`}
                            >
                              {temPremio ? "★ 10/10" : `${progresso}/10`}
                            </p>
                          </div>
                          <div className="w-full bg-black/40 h-2 rounded-full border border-white/5 overflow-hidden">
                            <div
                              className={`h-full transition-all ${temPremio ? "bg-yellow-500" : "bg-[#22c55e]"}`}
                              style={{ width: `${temPremio ? 100 : progresso * 10}%` }}
                            />
                          </div>
                          {temPremio && (
                            <p className="text-[8px] text-yellow-500 font-black uppercase text-center">
                              Próximo jogo é cortesia!
                            </p>
                          )}
                          {excedente > 0 && (
                            <p className="text-xs font-bold text-primary text-center">
                              +{excedente} bolinhas excedentes
                            </p>
                          )}
                        </div>
                        {horaPref && (
                          <div
                            className={cn(
                              "mb-3 p-2 rounded-xl border flex items-center justify-between text-[10px] font-black uppercase",
                              isPrefNoturno
                                ? "bg-red-500/10 border-red-500/30 text-red-300"
                                : "bg-[#22c55e]/10 border-[#22c55e]/30 text-[#22c55e]",
                            )}
                          >
                            <span className="flex items-center gap-1">
                              <Clock size={12} /> Horário preferido
                            </span>
                            <span>
                              {horaPref} ({horaPrefQt}x)
                            </span>
                          </div>
                        )}
                        {reservasCliente.length > 0 && (
                          <div className="mt-3 pt-3 border-t border-white/5 space-y-1">
                            <p className="text-[8px] font-black text-gray-600 uppercase">
                              Histórico ({reservasCliente.length})
                            </p>
                            <div className="max-h-52 overflow-y-auto space-y-1 pr-1">
                              {reservasCliente.slice(0, 20).map((r) => {
                                const pres = r.presenca || "pendente";
                                const presCfg: Record<string, { txt: string; cls: string }> = {
                                  compareceu: { txt: "✓ JOGOU", cls: "bg-[#22c55e]/20 text-[#22c55e]" },
                                  faltou: { txt: "✗ FALTOU", cls: "bg-red-500/20 text-red-400" },
                                  cancelou: { txt: "⊘ CANCELOU", cls: "bg-red-700/30 text-red-300" },
                                  pendente: { txt: "—", cls: "bg-gray-500/20 text-gray-400" },
                                };
                                const cfg = presCfg[pres] || presCfg.pendente;
                                return (
                                  <div
                                    key={r.id}
                                    className="flex flex-col gap-1 bg-white/[0.02] rounded-lg p-2 border border-white/5"
                                  >
                                    <div className="flex justify-between items-center text-[9px]">
                                      <span className="text-gray-300 font-bold">
                                        {new Date(r.data_reserva + "T00:00:00").toLocaleDateString("pt-BR")}{" "}
                                        <span className="text-gray-500">
                                          {r.horario_inicio?.slice(0, 5)}
                                        </span>
                                      </span>
                                      <Badge
                                        className={cn("text-[7px] font-black border-none", cfg.cls)}
                                      >
                                        {cfg.txt}
                                      </Badge>
                                    </div>
                                    <div className="flex gap-1">
                                      <button
                                        onClick={() => marcarPresenca(r.id, "compareceu")}
                                        className={cn(
                                          "flex-1 text-[8px] font-black uppercase py-1 rounded border transition-all",
                                          pres === "compareceu"
                                            ? "bg-[#22c55e] text-black border-[#22c55e]"
                                            : "bg-transparent text-[#22c55e] border-[#22c55e]/40 hover:bg-[#22c55e]/10",
                                        )}
                                      >
                                        Jogou
                                      </button>
                                      <button
                                        onClick={() => marcarPresenca(r.id, "faltou")}
                                        className={cn(
                                          "flex-1 text-[8px] font-black uppercase py-1 rounded border transition-all",
                                          pres === "faltou"
                                            ? "bg-red-500 text-white border-red-500"
                                            : "bg-transparent text-red-400 border-red-500/40 hover:bg-red-500/10",
                                        )}
                                      >
                                        Faltou
                                      </button>
                                      <button
                                        onClick={() => marcarPresenca(r.id, "cancelou")}
                                        className={cn(
                                          "flex-1 text-[8px] font-black uppercase py-1 rounded border transition-all",
                                          pres === "cancelou"
                                            ? "bg-red-700 text-white border-red-700"
                                            : "bg-transparent text-red-300 border-red-700/40 hover:bg-red-700/10",
                                        )}
                                      >
                                        Cancel.
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
            </Card>
          </TabsContent>


          {/* VIP/PACOTES */}
          <TabsContent value="vip">
            <Card className="bg-[#0c120f] border-white/5 p-8 rounded-[2.5rem]">
              <h3 className="text-2xl font-black italic uppercase flex items-center gap-3 mb-6">
                <Crown className="text-[#22c55e]" /> Pacotes com Desconto
              </h3>
              <div className="space-y-4">
                {mensalistas.map((m) => (
                  <div
                    key={m.id}
                    className="p-6 bg-white/5 border border-white/10 rounded-[2rem] flex flex-col md:flex-row justify-between items-start md:items-center gap-4"
                  >
                    <div className="flex items-center gap-6">
                      <div className="text-center bg-black/40 p-3 rounded-2xl min-w-[70px]">
                        <p className="text-[10px] font-bold text-gray-400 uppercase">Dia</p>
                        <p className="text-xl font-black text-[#22c55e] italic">{m.dia}</p>
                      </div>
                      <div>
                        <p className="font-black italic uppercase text-lg text-white">{m.nome}</p>
                        <p className="text-[10px] text-gray-500 font-bold uppercase">
                          Toda {m.dia} às {m.horario} • {m.metodoPgto}
                        </p>
                        <Badge
                          className={
                            m.status_pagamento === "em_atraso"
                              ? "bg-red-500/10 text-red-500 mt-1"
                              : "bg-[#22c55e]/10 text-[#22c55e] mt-1"
                          }
                        >
                          {m.status_pagamento === "em_atraso" ? "Em Atraso" : "Em Dia"}
                        </Badge>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <Dialog
                        open={editandoVipId === m.id}
                        onOpenChange={(open) => {
                          if (!open) setEditandoVipId(null);
                        }}
                      >
                        <DialogTrigger asChild>
                          <Button
                            variant="outline"
                            size="sm"
                            className="border-white/10 text-blue-400 rounded-xl"
                            onClick={() => {
                              setEditandoVipId(m.id!);
                              setEditVipForm({ dia: m.dia, horario: m.horario, metodoPgto: m.metodoPgto });
                            }}
                          >
                            <Edit size={14} className="mr-1" /> Editar
                          </Button>
                        </DialogTrigger>
                        <DialogContent className="bg-[#0c120f] border-white/10 text-white rounded-[2rem]">
                          <DialogHeader>
                            <DialogTitle className="italic uppercase font-black">Editar Reserva VIP</DialogTitle>
                          </DialogHeader>
                          <div className="space-y-4 pt-4">
                            <div>
                              <label className="text-[10px] font-bold uppercase text-gray-500">Dia Fixo</label>
                              <Select
                                value={editVipForm.dia}
                                onValueChange={(v) => setEditVipForm((p) => ({ ...p, dia: v }))}
                              >
                                <SelectTrigger className="bg-white/5 border-white/10 mt-1">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  {["SEG", "TER", "QUA", "QUI", "SEX", "SÁB", "DOM"].map((d) => (
                                    <SelectItem key={d} value={d}>
                                      {d}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                            <div>
                              <label className="text-[10px] font-bold uppercase text-gray-500">Horário</label>
                              <Input
                                type="time"
                                value={editVipForm.horario}
                                onChange={(e) => setEditVipForm((p) => ({ ...p, horario: e.target.value }))}
                                className="bg-white/5 border-white/10 mt-1"
                              />
                            </div>
                            <div>
                              <label className="text-[10px] font-bold uppercase text-gray-500">Pagamento</label>
                              <Select
                                value={editVipForm.metodoPgto}
                                onValueChange={(v) => setEditVipForm((p) => ({ ...p, metodoPgto: v }))}
                              >
                                <SelectTrigger className="bg-white/5 border-white/10 mt-1">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="PIX">PIX</SelectItem>
                                  <SelectItem value="Dinheiro">Dinheiro</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                            <Button
                              className="w-full bg-[#22c55e] text-black font-black"
                              onClick={() => handleEditarVip(m.id!)}
                            >
                              Salvar Alterações
                            </Button>
                          </div>
                        </DialogContent>
                      </Dialog>
                      <Button
                        variant="outline"
                        size="sm"
                        className="border-red-500/20 text-red-500 rounded-xl"
                        onClick={() => handleCancelarVip(m.id!)}
                      >
                        <Ban size={14} className="mr-1" /> Cancelar
                      </Button>
                    </div>
                  </div>
                ))}
                {mensalistas.length === 0 && (
                  <div className="text-center py-20 border-2 border-dashed border-white/5 rounded-[2rem]">
                    <p className="text-gray-600 italic font-bold">Nenhum mensalista cadastrado.</p>
                  </div>
                )}
              </div>
            </Card>
          </TabsContent>

          {/* ALERTAS */}
          <TabsContent value="alertas">
            <Card className="bg-[#0c120f] border-white/5 p-6 rounded-[2.5rem]">
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-xl font-black italic uppercase flex items-center gap-2">
                  <BellRing className="text-yellow-500" /> Alertas
                </h3>
                <Button
                  onClick={() => {
                    setNovoAlertaForm({ cliente_id: "", tipo: "neutra", observacao: "" });
                    setModalNovoAlertaAberto(true);
                  }}
                  className="bg-[#22c55e] text-black font-black rounded-xl"
                >
                  + NOVO ALERTA
                </Button>
              </div>
              <div className="space-y-3">
                {alertas.map((a) => (
                  <div
                    key={a.id}
                    className={cn(
                      "p-4 rounded-2xl border flex items-start gap-4",
                      a.tipo === "negativa"
                        ? "bg-red-500/5 border-red-500/20"
                        : a.tipo === "positiva"
                          ? "bg-[#22c55e]/5 border-[#22c55e]/20"
                          : "bg-blue-500/5 border-blue-500/20",
                    )}
                  >
                    <AlertCircle
                      size={20}
                      className={
                        a.tipo === "negativa"
                          ? "text-red-500"
                          : a.tipo === "positiva"
                            ? "text-[#22c55e]"
                            : "text-blue-400"
                      }
                    />
                    <div>
                      <p className="font-black uppercase text-sm">{a.cliente}</p>
                      <p className="text-sm text-gray-400 italic">"{a.obs}"</p>
                    </div>
                  </div>
                ))}
              </div>
              <Dialog open={modalNovoAlertaAberto} onOpenChange={setModalNovoAlertaAberto}>
                <DialogContent className="bg-[#0c120f] border-white/10 text-white rounded-[2rem]">
                  <DialogHeader>
                    <DialogTitle className="italic uppercase font-black">Novo Alerta</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4 pt-2">
                    <Select
                      value={novoAlertaForm.cliente_id}
                      onValueChange={(v) => setNovoAlertaForm((p) => ({ ...p, cliente_id: v }))}
                    >
                      <SelectTrigger className="bg-white/5 border-white/10">
                        <SelectValue placeholder="Selecione o cliente" />
                      </SelectTrigger>
                      <SelectContent>
                        {clientes.map((c) => (
                          <SelectItem key={c.id} value={String(c.id)}>
                            {c.nome}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Select
                      value={novoAlertaForm.tipo}
                      onValueChange={(v) => setNovoAlertaForm((p) => ({ ...p, tipo: v as any }))}
                    >
                      <SelectTrigger className="bg-white/5 border-white/10">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="positiva">Positiva</SelectItem>
                        <SelectItem value="negativa">Negativa</SelectItem>
                        <SelectItem value="neutra">Neutra</SelectItem>
                      </SelectContent>
                    </Select>
                    <Textarea
                      value={novoAlertaForm.observacao}
                      onChange={(e) => setNovoAlertaForm((p) => ({ ...p, observacao: e.target.value }))}
                      className="bg-white/5 border-white/10 min-h-[80px]"
                      placeholder="Observação..."
                    />
                    <Button
                      className="w-full bg-[#22c55e] text-black font-black"
                      onClick={async () => {
                        if (!novoAlertaForm.cliente_id || !novoAlertaForm.observacao.trim())
                          return toast({ variant: "destructive", title: "Preencha todos os campos" });
                        const cli = clientes.find((c) => c.id === Number(novoAlertaForm.cliente_id));
                        await supabase.from("observacoes_clientes").insert([
                          {
                            cliente_id: Number(novoAlertaForm.cliente_id),
                            cliente_nome: cli?.nome,
                            tipo: novoAlertaForm.tipo,
                            observacao: novoAlertaForm.observacao.trim(),
                          },
                        ]);
                        toast({ title: "Alerta criado!" });
                        setModalNovoAlertaAberto(false);
                        buscarDadosIniciais();
                      }}
                    >
                      Salvar
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            </Card>
          </TabsContent>
          {/* FINANCEIRO */}
          <TabsContent value="financeiro" className="space-y-8">
            <Card className="bg-[#0c120f] border-white/5 rounded-[2rem] overflow-hidden">
              <div className="p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-[10px] text-gray-500 uppercase font-black tracking-widest">Data do Financeiro</p>
                  <p className="text-lg font-black text-white">{diaSelecionado.toLocaleDateString("pt-BR")}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-10 w-10 bg-white/5 border-white/10 text-white hover:bg-white/10"
                    onClick={() => alterarDiaSelecionado(-1)}
                    aria-label="Dia anterior"
                  >
                    <ChevronLeft size={16} />
                  </Button>
                  <Input
                    type="date"
                    value={dataFinanceiroInput}
                    onChange={(event) => {
                      const [ano, mes, dia] = event.target.value.split("-").map(Number);
                      if (ano && mes && dia) selecionarDia(new Date(ano, mes - 1, dia));
                    }}
                    className="h-10 w-[150px] bg-white/5 border-white/10 text-white font-bold"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-10 w-10 bg-white/5 border-white/10 text-white hover:bg-white/10"
                    onClick={() => alterarDiaSelecionado(1)}
                    aria-label="Próximo dia"
                  >
                    <ChevronRight size={16} />
                  </Button>
                </div>
              </div>
            </Card>

            {/* Resumo do dia */}
            <Card className="bg-[#0c120f] border-white/5 rounded-[2.5rem] overflow-hidden">
              <div className="bg-[#22c55e] p-4 flex items-center gap-2 text-black font-black uppercase text-sm italic">
                <DollarSign size={18} /> Financeiro do Dia — {diaSelecionado.toLocaleDateString("pt-BR")}
              </div>
              <div className="p-6 space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-4 bg-white/5 rounded-xl border border-white/5">
                    <p className="text-[10px] text-gray-400 uppercase font-black">PIX</p>
                    <p className="text-xl font-black text-blue-400">R$ {resumoFinanceiro.pix.toFixed(2)}</p>
                  </div>
                  <div className="p-4 bg-white/5 rounded-xl border border-white/5">
                    <p className="text-[10px] text-gray-400 uppercase font-black">Dinheiro</p>
                    <p className="text-xl font-black text-yellow-400">R$ {resumoFinanceiro.dinheiro.toFixed(2)}</p>
                  </div>
                </div>
                <div className="p-4 bg-[#22c55e]/10 rounded-xl border border-[#22c55e]/20 flex justify-between items-center">
                  <span className="text-xs uppercase font-black italic">Total Recebido:</span>
                  <span className="font-black text-[#22c55e] text-xl">
                    R$ {(resumoFinanceiro.pix + resumoFinanceiro.dinheiro).toFixed(2)}
                  </span>
                </div>
                <div className="p-4 bg-red-500/10 rounded-xl border border-red-500/20 flex justify-between items-center">
                  <span className="text-xs uppercase font-black italic">A receber:</span>
                  <span className="font-black text-red-500">R$ {resumoFinanceiro.restante.toFixed(2)}</span>
                </div>
              </div>
            </Card>

            {/* Todas as reservas */}
            <Card className="bg-[#0c120f] border-white/5 rounded-[2.5rem] overflow-hidden">
              <div className="bg-white/5 p-4 flex items-center gap-2 text-white font-black uppercase text-sm italic border-b border-white/5">
                <LucideCalendar size={18} /> Todas as Reservas
              </div>
              <ScrollArea className="max-h-[500px]">
                <div className="p-4 space-y-3">
                  {(() => {
                    if (reservasFinanceiroDoDia.length === 0) return (
                      <p className="text-center text-gray-500 text-sm py-8">Nenhuma reserva neste dia.</p>
                    );
                    return [...reservasFinanceiroAtivasDoDia, ...reservasFinanceiroCanceladasDoDia].map((r) => {
                      // Calcular valor pago com base nos pagamentos aprovados
                      const pagamentosReserva = listaPagamentos.filter((p) => p.reserva_id === r.id);
                      const totalPagoReal = pagamentosReserva.reduce((a, p) => a + Number(p.valor), 0);
                      const restante = Math.max(Number(r.valor_total || 0) - totalPagoReal, 0);
                      const nomeCliente = r.clientes?.nome || r.cliente_nome || "—";
                      const cliData = clientes.find((c: any) => c.id === (r as any).cliente_id);
                      const jogosCli = cliData?.reservas_concluidas || 0;
                      const fidelOk = jogosCli >= 10;
                      const itensReserva = itensReservaMap[r.id] || [];
                      const aluguéisPendentes = itensReserva.filter((it: any) => it.tipo === "aluguel" && !it.pago);
                      const temAluguelPendente = aluguéisPendentes.length > 0;
                      const aluguéisDevolvidos = itensReserva.filter((it: any) => it.tipo === "aluguel" && it.pago);
                      const temAluguel = itensReserva.some((it: any) => it.tipo === "aluguel");
                      return (
                        <div key={r.id} className="bg-white/5 border border-white/5 rounded-2xl p-4 space-y-3">
                          <div className="flex justify-between items-start">
                            <div>
                              <p className="font-black text-sm flex items-center gap-2 flex-wrap">
                                {nomeCliente}
                                <span className="text-[9px] text-gray-500 font-normal">#{r.id}</span>
                                {(r as any).cliente_id && (
                                  <Badge className={cn(
                                    "text-[8px] font-black px-2 py-0",
                                    fidelOk ? "bg-[#22c55e]/20 text-[#22c55e] border border-[#22c55e]/40" : "bg-white/5 text-gray-400"
                                  )}>
                                    ⚽ {jogosCli}/10
                                  </Badge>
                                )}
                              </p>
                              <p className="text-[10px] text-gray-400">
                                {r.tipo === "venda_direta" ? (
                                  <>🛒 Venda Direta — {r.forma_pagamento || "Aguardando baixa"}</>
                                ) : (
                                  <>{r.horario_inicio?.slice(0, 5)} às {r.horario_fim?.slice(0, 5) || "--:--"} — {r.tipo === "pacote" ? "Pacote" : "Avulsa"} — {r.forma_pagamento || "—"}</>
                                )}
                              </p>
                            </div>
                            <div className="text-right">
                              {(() => {
                                // Considera pago quando: (a) o registro de reserva já está marcado como pago,
                                // (b) há pagamento cobrindo o valor total, ou (c) é cortesia fidelidade (valor 0 + pagamento fidelidade registrado).
                                const ehFidelidadeQuitada = pagamentosReserva.some((p: any) => p.forma_pagamento === "fidelidade");
                                const estaPago = (r as any).pago === true
                                  || (totalPagoReal >= Number(r.valor_total || 0) && totalPagoReal > 0)
                                  || (Number(r.valor_total || 0) === 0 && ehFidelidadeQuitada);
                                return (
                                  <Badge className={estaPago ? "bg-[#22c55e]/20 text-[#22c55e]" : r.status === "cancelada" ? "bg-red-500/20 text-red-400" : "bg-yellow-500/20 text-yellow-400"}>
                                    {estaPago ? "Pago" : r.status === "cancelada" ? "Cancelada" : "Pendente"}
                                  </Badge>
                                );
                              })()}
                            </div>
                          </div>
                          <div className="grid grid-cols-3 gap-2 text-[10px]">
                            <div>
                              <p className="text-gray-500 uppercase font-bold">Total</p>
                              <p className="font-black">R$ {Number(r.valor_total || 0).toFixed(2)}</p>
                            </div>
                            <div>
                              <p className="text-gray-500 uppercase font-bold">Pago</p>
                              <p className="font-black text-[#22c55e]">R$ {totalPagoReal.toFixed(2)}</p>
                            </div>
                            <div>
                              <p className="text-gray-500 uppercase font-bold">Restante</p>
                              <p className={`font-black ${restante > 0 ? "text-red-400" : "text-gray-500"}`}>R$ {restante.toFixed(2)}</p>
                            </div>
                          </div>

                          {/* Botão Dar Baixa */}
                          {restante > 0 && r.status !== "cancelada" && (
                            <Button
                              size="sm"
                              className="w-full bg-[#22c55e] text-black font-black text-xs h-10 rounded-xl uppercase"
                              onClick={() => {
                                setDarBaixaReserva(r);
                                setLiquidarValorCustom("");
                                setLiquidarMetodo("dinheiro");
                                limparPixFinanceiro();
                                setDarBaixaAberto(true);
                              }}
                            >
                              <DollarSign size={14} className="mr-1" /> Dar Baixa
                            </Button>
                          )}

                          {/* Aluguéis: lista + devolução de estoque */}
                          {temAluguel && (
                            <div className="bg-purple-500/5 border border-purple-500/20 rounded-xl p-3 space-y-2">
                              <div className="flex items-center justify-between">
                                <p className="text-[10px] uppercase font-black text-purple-300 flex items-center gap-1">
                                  📦 Aluguéis ({itensReserva.filter((it: any) => it.tipo === "aluguel").length})
                                </p>
                                {!temAluguelPendente && aluguéisDevolvidos.length > 0 && (
                                  <Badge className="bg-[#22c55e]/20 text-[#22c55e] text-[8px] font-black">
                                    ✓ Devolvido
                                  </Badge>
                                )}
                              </div>
                              <ul className="space-y-1">
                                {itensReserva
                                  .filter((it: any) => it.tipo === "aluguel")
                                  .map((it: any) => (
                                    <li
                                      key={it.id}
                                      className="flex justify-between items-center text-[10px]"
                                    >
                                      <span className="text-gray-300">
                                        {it.quantidade}× {it.produtos?.nome || "Item"}
                                      </span>
                                      <Badge
                                        className={cn(
                                          "text-[8px] font-black",
                                          it.pago
                                            ? "bg-[#22c55e]/20 text-[#22c55e]"
                                            : "bg-yellow-500/20 text-yellow-400"
                                        )}
                                      >
                                        {it.pago ? "Devolvido" : "Pendente"}
                                      </Badge>
                                    </li>
                                  ))}
                              </ul>
                              {temAluguelPendente && (
                                <Button
                                  size="sm"
                                  className="w-full bg-purple-500 hover:bg-purple-600 text-white font-black text-xs h-9 rounded-xl uppercase"
                                  onClick={async () => {
                                    if (!confirm(`Confirmar devolução de ${aluguéisPendentes.length} item(ns) ao estoque?`)) return;
                                    await handleDevolverEstoque(r.id);
                                  }}
                                >
                                  📦 Devolver ao Estoque
                                </Button>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    });
                  })()}
                </div>
              </ScrollArea>
            </Card>
          </TabsContent>

        </Tabs>
      </main>

      {/* MODAL DAR BAIXA */}
      <Dialog open={darBaixaAberto} onOpenChange={(open) => { if (!open) { setDarBaixaAberto(false); limparPixFinanceiro(); } }}>
        <DialogContent className="bg-[#0c120f] border-white/10 text-white rounded-2xl sm:rounded-[2rem] w-[calc(100%-1rem)] max-w-md outline-none p-0 gap-0 flex flex-col h-[calc(100dvh-1rem)] sm:h-auto sm:max-h-[92dvh] overflow-hidden">
          <DialogHeader className="px-6 pt-6 pb-2 shrink-0">
            <DialogTitle className="italic uppercase flex items-center gap-2 text-lg font-black">
              <DollarSign className="text-[#22c55e]" size={20} /> Dar Baixa
            </DialogTitle>
          </DialogHeader>
          <div className="flex-1 min-h-0 overflow-y-scroll overscroll-contain touch-pan-y px-4 sm:px-6 pb-28 custom-scrollbar [-webkit-overflow-scrolling:touch]">
          {darBaixaReserva && (() => {
            const pagamentosReserva = listaPagamentos.filter((p) => p.reserva_id === darBaixaReserva.id);
            const totalPagoReal = pagamentosReserva.reduce((a, p) => a + Number(p.valor), 0);
            const restante = Math.max(Number(darBaixaReserva.valor_total || 0) - totalPagoReal, 0);
            const nomeCliente = darBaixaReserva.clientes?.nome || darBaixaReserva.cliente_nome || "—";
            const clienteIdReserva = (darBaixaReserva as any).cliente_id;
            const clienteData = clientes.find((c: any) => c.id === clienteIdReserva);
            const jogosCompletos = clienteData?.reservas_concluidas || 0;
            const fidelidadeDisponivel = jogosCompletos >= 10 && !!clienteIdReserva;
            return (
              <div className="space-y-4 pt-2">
                {/* Info da reserva */}
                <div className="bg-white/5 p-4 rounded-xl border border-white/5 space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-400">Atleta:</span>
                    <span className="text-white font-black">{nomeCliente}</span>
                  </div>
                  {clienteIdReserva && (
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-400">Jogos Concluídos:</span>
                      <span className={cn("font-black", fidelidadeDisponivel ? "text-[#22c55e]" : "text-white")}>
                        {jogosCompletos} / 10 {fidelidadeDisponivel && "⚽"}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-400">Horário:</span>
                    <span className="text-white font-bold">{darBaixaReserva.horario_inicio?.slice(0, 5)} às {darBaixaReserva.horario_fim?.slice(0, 5) || "--:--"}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-400">Valor Total:</span>
                    <span className="text-white font-black">R$ {Number(darBaixaReserva.valor_total || 0).toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-400">Já Pago:</span>
                    <span className="text-[#22c55e] font-black">R$ {totalPagoReal.toFixed(2)}</span>
                  </div>
                  <div className="border-t border-white/10 pt-2 flex justify-between text-sm">
                    <span className="text-red-400 font-bold">Restante:</span>
                    <span className="text-red-400 font-black text-lg">R$ {restante.toFixed(2)}</span>
                  </div>
                </div>

                {/* Método de pagamento */}
                <div>
                  <p className="text-[10px] font-black uppercase text-gray-500 mb-2">Forma de Pagamento</p>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { value: "dinheiro" as const, label: "Dinheiro", icon: "💵", disabled: false },
                      { value: "pix" as const, label: "PIX QR Code", icon: "📱", disabled: false },
                      { value: "pix_email" as const, label: "PIX E-mail", icon: "📧", disabled: false },
                      { value: "fidelidade" as const, label: "Fidelidade", icon: "⚽", disabled: !fidelidadeDisponivel },
                    ].map((m) => (
                      <button
                        key={m.value}
                        disabled={m.disabled}
                        onClick={() => {
                          if (m.value === "fidelidade" && !fidelidadeDisponivel) {
                            if (!clienteIdReserva) {
                              toast({ variant: "destructive", title: "Sem cliente cadastrado", description: "Esta reserva não tem atleta cadastrado. Cartão fidelidade só funciona com clientes cadastrados." });
                            } else {
                              toast({ variant: "destructive", title: "⚽ Cartão indisponível", description: `${nomeCliente} tem ${jogosCompletos}/10 jogos. Faltam ${10 - jogosCompletos} jogos para liberar a cortesia.` });
                            }
                            return;
                          }
                          setLiquidarMetodo(m.value);
                          limparPixFinanceiro();
                          if (m.value === "fidelidade") setLiquidarValorCustom(restante.toFixed(2));
                        }}
                        className={cn(
                          "p-3 rounded-xl border-2 text-center transition-all",
                          m.disabled && "opacity-40",
                          liquidarMetodo === m.value
                            ? "border-[#22c55e] bg-[#22c55e]/10"
                            : "border-white/10 hover:border-white/20"
                        )}
                      >
                        <p className="text-lg">{m.icon}</p>
                        <p className="text-[9px] font-black uppercase text-white">{m.label}</p>
                        {m.value === "fidelidade" && !fidelidadeDisponivel && clienteIdReserva && (
                          <p className="text-[7px] text-yellow-400 font-bold mt-0.5">{jogosCompletos}/10</p>
                        )}
                      </button>
                    ))}
                  </div>
                  {liquidarMetodo === "fidelidade" && fidelidadeDisponivel && (
                    <p className="text-[10px] text-[#22c55e] font-bold mt-2 bg-[#22c55e]/10 p-2 rounded-xl border border-[#22c55e]/30">
                      ⚽ Cortesia do cartão fidelidade. Cobre R$ {restante.toFixed(2)} (todo o restante). O contador será reduzido em 10 jogos após confirmação.
                    </p>
                  )}
                  {!fidelidadeDisponivel && clienteIdReserva && (
                    <p className="text-[10px] text-yellow-400 font-bold mt-2 bg-yellow-500/5 p-2 rounded-xl border border-yellow-500/20">
                      ⚽ Fidelidade: {nomeCliente} tem {jogosCompletos}/10 jogos. Faltam {10 - jogosCompletos} jogos para liberar cortesia.
                    </p>
                  )}
                  {!fidelidadeDisponivel && clienteIdReserva && (
                    <p className="text-[9px] text-gray-500 mt-2 italic">
                      Cartão fidelidade indisponível: cliente tem {jogosCompletos}/10 jogos.
                    </p>
                  )}
                </div>

                {/* Valor (oculto para fidelidade — sempre cobre o restante) */}
                {liquidarMetodo !== "fidelidade" && (
                  <div>
                    <p className="text-[10px] font-black uppercase text-gray-500 mb-1">Valor a Receber (R$)</p>
                    <Input
                      type="number"
                      min="0.01"
                      max={restante}
                      step="0.01"
                      placeholder={`Até R$ ${restante.toFixed(2)}`}
                      value={liquidarValorCustom}
                      onChange={(e) => setLiquidarValorCustom(e.target.value)}
                      className="bg-white/5 border-white/10 text-white h-14 rounded-xl text-lg font-black text-center"
                    />
                    <button
                      onClick={() => setLiquidarValorCustom(restante.toFixed(2))}
                      className="text-[9px] text-[#22c55e] font-bold mt-1 hover:underline"
                    >
                      Preencher valor total restante (R$ {restante.toFixed(2)})
                    </button>
                    {liquidarValorCustom && Number(liquidarValorCustom) > 0 && Number(liquidarValorCustom) < restante && (
                      <p className="text-[9px] text-yellow-400 mt-1 font-bold">
                        ⚠️ Pagamento parcial: ainda restará R$ {(restante - Number(liquidarValorCustom)).toFixed(2)}
                      </p>
                    )}
                  </div>
                )}

                {liquidarMetodo === "pix_email" && (
                  <div className="bg-white/5 border border-[#22c55e]/20 rounded-xl p-4 space-y-2">
                    <p className="text-[10px] text-[#22c55e] font-bold uppercase text-center">Chave PIX (e-mail)</p>
                    <div className="flex gap-2">
                      <Input value={PIX_CHAVE_EMAIL} readOnly className="bg-white/5 border-white/10 text-white text-xs h-9 flex-1" />
                      <Button size="sm" variant="outline" className="h-9 border-[#22c55e] text-[#22c55e]" onClick={() => { navigator.clipboard.writeText(PIX_CHAVE_EMAIL); toast({ title: "Chave copiada!" }); }}>
                        <Copy size={12} />
                      </Button>
                    </div>
                    <p className="text-[9px] text-yellow-400 font-bold text-center">Confira o comprovante antes de confirmar.</p>
                  </div>
                )}

                {/* PIX QR Code quando gerado */}
                {pixDataFinanceiro && liquidarMetodo === "pix" && (
                  <div className="bg-white/5 border border-[#22c55e]/20 rounded-xl p-4 space-y-3">
                    <p className="text-[10px] text-[#22c55e] font-bold uppercase text-center">PIX Gerado — R$ {pixDataFinanceiro.valorPago.toFixed(2)}</p>
                    {pixDataFinanceiro.qrCodeBase64 && (
                      <img src={`data:image/png;base64,${pixDataFinanceiro.qrCodeBase64}`} alt="QR PIX" className="w-44 h-44 mx-auto rounded-lg bg-white p-2" />
                    )}
                    {pixDataFinanceiro.copiaECola && (
                      <div className="flex gap-2">
                        <Input value={pixDataFinanceiro.copiaECola} readOnly className="bg-white/5 border-white/10 text-white text-[9px] h-8 flex-1" />
                        <Button size="sm" variant="outline" className="h-8 border-[#22c55e] text-[#22c55e]" onClick={() => { navigator.clipboard.writeText(pixDataFinanceiro.copiaECola); toast({ title: "Copiado!" }); }}>
                          <Copy size={12} />
                        </Button>
                      </div>
                    )}
                    <Button
                      size="sm"
                      className="fixed z-[60] bottom-4 sm:bottom-[calc(4dvh+1rem)] left-1/2 -translate-x-1/2 w-[calc(100%-3rem)] max-w-[24rem] bg-[#22c55e] text-black font-black uppercase h-14 rounded-xl shadow-2xl"
                      onClick={() => {
                        handleLiquidarReserva(darBaixaReserva.id, pixDataFinanceiro.valorPago, "pix");
                        setDarBaixaAberto(false);
                      }}
                    >
                      <CheckCircle size={14} className="mr-1" /> Confirmar Pagamento PIX
                    </Button>
                  </div>
                )}

                {/* Botão de ação */}
                {!(pixDataFinanceiro && liquidarMetodo === "pix") && (
                  <Button
                    disabled={
                      liquidarMetodo === "fidelidade"
                        ? !fidelidadeDisponivel || restante <= 0
                        : !liquidarValorCustom || Number(liquidarValorCustom) <= 0 || Number(liquidarValorCustom) > restante || isCarregandoPixFinanceiro
                    }
                    className="fixed z-[60] bottom-4 sm:bottom-[calc(4dvh+1rem)] left-1/2 -translate-x-1/2 w-[calc(100%-3rem)] max-w-[24rem] bg-[#22c55e] text-black font-black uppercase h-14 rounded-xl shadow-2xl"
                    onClick={() => {
                      if (liquidarMetodo === "fidelidade") {
                        handleLiquidarReserva(darBaixaReserva.id, restante, "fidelidade");
                        setDarBaixaAberto(false);
                        return;
                      }
                      const val = Number(liquidarValorCustom);
                      if (val <= 0 || val > restante) {
                        toast({ variant: "destructive", title: "Valor inválido" });
                        return;
                      }
                      if (liquidarMetodo === "pix_email") {
                        handleLiquidarReserva(darBaixaReserva.id, val, "pix_email");
                        setDarBaixaAberto(false);
                      } else if (liquidarMetodo === "pix") {
                        handleGerarPixFinanceiro(darBaixaReserva.id, val);
                      } else {
                        handleLiquidarReserva(darBaixaReserva.id, val, "dinheiro");
                        setDarBaixaAberto(false);
                      }
                    }}
                  >
                    {isCarregandoPixFinanceiro ? "Gerando PIX..." :
                     liquidarMetodo === "fidelidade" ? `⚽ Aplicar Cortesia Fidelidade — R$ ${restante.toFixed(2)}` :
                     liquidarMetodo === "pix" ? `Gerar PIX — R$ ${liquidarValorCustom || "0.00"}` :
                     liquidarMetodo === "pix_email" ? `Confirmar PIX E-mail — R$ ${liquidarValorCustom || "0.00"}` :
                     `Confirmar Dinheiro — R$ ${liquidarValorCustom || "0.00"}`}
                  </Button>
                )}
              </div>
            );
          })()}
          </div>
        </DialogContent>
      </Dialog>

      {/* MODAL TERMOS PÓS-PAGAMENTO */}
      <Dialog
        open={isTermosAberto}
        onOpenChange={(open) => {
          if (!open && aceitouTermos) setIsTermosAberto(false);
        }}
      >
        <DialogContent className="bg-[#0c120f] border-white/10 text-white max-w-[480px] rounded-[2rem] p-8 outline-none">
          <DialogHeader>
            <DialogTitle className="text-lg font-black italic uppercase text-[#22c55e] flex items-center gap-2">
              <CheckCircle2 size={20} /> Reserva Confirmada
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="bg-[#22c55e]/10 border border-[#22c55e]/30 rounded-2xl p-4">
              <p className="text-[10px] font-bold text-white leading-relaxed uppercase">
                RESERVA CONFIRMADA. CANCELAMENTO ATÉ 24H ANTES: COMUNICAR VIA WHATSAPP (98 99991-0535). REMARCAÇÃO
                MÁXIMO SEMANA SEGUINTE, MESMO TURNO. APÓS 24H NÃO HAVERÁ RESSARCIMENTO.
              </p>
            </div>
            <a
              href="/regras-arena.pdf"
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-center gap-2 text-[#22c55e] text-xs font-black uppercase underline"
            >
              📄 Regras da Arena
            </a>
            <label className="flex items-start gap-3 cursor-pointer bg-white/5 p-3 rounded-2xl border border-white/10">
              <input
                type="checkbox"
                checked={aceitouTermos}
                onChange={(e) => setAceitouTermos(e.target.checked)}
                className="mt-1 accent-[#22c55e] w-5 h-5"
              />
              <span className="text-[10px] font-bold text-gray-300 uppercase">
                Concordo com os termos e regras da Arena Cedro.
              </span>
            </label>
            <Button
              disabled={!aceitouTermos}
              onClick={() => {
                setIsTermosAberto(false);
                setReservaCriada(false);
                toast({ title: "✅ Reserva finalizada!" });
              }}
              className="w-full bg-[#22c55e] text-black font-black uppercase h-12 rounded-xl disabled:opacity-30"
            >
              Confirmar
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* MODAL REMARCAÇÃO */}
      <Dialog open={remarcarModal} onOpenChange={setRemarcarModal}>
        <DialogContent className="bg-[#0c120f] border-white/10 text-white max-w-[400px] rounded-[2rem] p-8 outline-none">
          <DialogHeader>
            <DialogTitle className="text-lg font-black italic uppercase text-[#22c55e] flex items-center gap-2">
              <RefreshCcw size={18} /> Remarcar Reserva
            </DialogTitle>
          </DialogHeader>
          {remarcarReserva && (
            <div className="space-y-4 pt-2">
              <div className="bg-white/5 p-3 rounded-xl border border-white/5">
                <p className="text-[10px] text-gray-500 uppercase font-bold">Atual</p>
                <p className="font-black text-white text-sm">
                  {new Date(remarcarReserva.data_reserva + "T00:00:00").toLocaleDateString("pt-BR")} —{" "}
                  {remarcarReserva.horario_inicio?.slice(0, 5)}
                </p>
              </div>
              <div className="bg-yellow-500/10 border border-yellow-500/30 p-3 rounded-xl">
                <p className="text-[9px] text-yellow-300 font-bold">
                  ⚠️ Mesmo horário, mesmo turno. Máximo: semana seguinte.
                </p>
              </div>
              <div>
                <Label className="text-[10px] uppercase text-gray-500 font-bold">Nova Data</Label>
                <Input
                  type="date"
                  value={remarcarData}
                  onChange={(e) => setRemarcarData(e.target.value)}
                  className="bg-white/5 border-white/10 mt-1 text-white"
                />
              </div>
              <Button
                disabled={!remarcarData}
                onClick={handleRemarcarAtendente}
                className="w-full bg-[#22c55e] text-black font-black uppercase h-12 rounded-xl"
              >
                Remarcar
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* CONFIRMAÇÃO DE SAÍDA */}
      <Dialog open={showLogoutConfirm} onOpenChange={setShowLogoutConfirm}>
        <DialogContent className="bg-[#0c120f] border-white/10 text-white rounded-[2rem] max-w-sm outline-none">
          <DialogHeader>
            <DialogTitle className="text-lg font-black italic uppercase text-red-500 flex items-center gap-2">
              <LogOut size={20} /> Sair do Painel
            </DialogTitle>
          </DialogHeader>
          <p className="text-gray-400 text-sm">
            Tem certeza que deseja sair do painel operacional? Você será redirecionado para a tela de login corporativo.
          </p>
          <div className="flex gap-3 justify-end pt-2">
            <Button
              variant="outline"
              onClick={() => setShowLogoutConfirm(false)}
              className="bg-white/5 border-white/10 text-white hover:bg-white/10 rounded-xl font-black"
            >
              Cancelar
            </Button>
            <Button
              onClick={handleLogout}
              className="bg-red-600 hover:bg-red-700 text-white font-black rounded-xl"
            >
              Sim, Sair
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AtendenteDashboard;
