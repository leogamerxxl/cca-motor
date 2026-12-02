function r=raport_tractiune(out,p,folder)
% Date măsurate la borne, curent pozitiv din baterie spre invertor.
t=out.omega.Time; speed=out.omega.Data*p.r/p.gear*3.6;
target=out.omega_ref.Data*p.r/p.gear*3.6; ib=out.ibat.Data; vb=out.ubat.Data;
vc=out.udc.Data; pe=vb.*ib;
r.vmax_kmh=max(speed); r.verror_kmh=max(abs(speed-target)); r.vfinal_kmh=speed(end);
r.Udc_range_V=[min(vc) max(vc)]; r.Ubat_range_V=[min(vb) max(vb)];
r.Icel_range_A=[min(ib) max(ib)]/p.Np;
r.E_discharge_Wh=trapz(t,max(pe,0))/3600; r.E_charge_Wh=trapz(t,max(-pe,0))/3600;
r.soc_initial=out.soc.Data(1); r.soc_final=out.soc.Data(end);
r.soc_coulomb_error=(r.soc_final-r.soc_initial)+trapz(t,ib)/(3600*p.Ah);
r.charge_during_braking_Wh=-trapz(t(t>=p.ramp+p.hold),pe(t>=p.ramp+p.hold))/3600;
fprintf('PMSM: v_max %.2f km/h; final %.2f km/h; Udc %.1f ... %.1f V; energie netă recuperată la frânare %.3f Wh\n', ...
    r.vmax_kmh,r.vfinal_kmh,r.Udc_range_V,r.charge_during_braking_Wh);
if nargin<3,return;end
if ~exist(folder,'dir'),mkdir(folder);end
file=fopen(fullfile(folder,'pmsm_ciclu.json'),'w'); assert(file>=0);
cleanup=onCleanup(@()fclose(file)); fprintf(file,'%s\n',jsonencode(r,'PrettyPrint',true));
f=figure('Visible','off','Color','white','Position',[50 50 990 1020]);
tiledlayout(f,5,1,'TileSpacing','compact');
nexttile; plot(t,target,'--',t,speed); ylabel('v [km/h]'); legend('Referință P3','Vehicul'); grid on;
nexttile; plot(t,vc,t,vb); ylabel('U [V]'); legend('Circuit intermediar','Baterie');grid on;
nexttile; plot(t,ib/p.Np); ylabel('I celulă [A]'); grid on;
if any(strcmp(out.who,'T1'))
    nexttile; plot(out.T_cerut.Time,out.T_cerut.Data,'--',out.T_electric.Time,out.T_electric.Data, ...
        out.T1.Time,out.T1.Data,out.T_frana.Time,out.T_frana.Data/p.N);
    ylabel('Cuplu pe motor [N·m]'); legend('cerut','electric limitat','măsurat (față)','frâna mecanică'); grid on;
end
nexttile; plot(t,out.iq_ref.Data,'--',t,out.iq1.Data,t,out.id1.Data); ylabel('i_{dq} [A]'); xlabel('t [s]');
legend('i_q^*','i_q față','i_d față'); grid on;
exportgraphics(f,fullfile(folder,'pmsm_ciclu.png'),'Resolution',150); close(f);
end
