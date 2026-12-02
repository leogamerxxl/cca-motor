function verifica_tractiune
% Compilare și test dinamic în Simulink/Simscape, cu rezultate din senzori.
[mdl,p]=model_tractiune();
out=sim(mdl,'StopTime','0.12');
w=out.omega.Data; bus=out.udc.Data;
fprintf('Pornire: omega final %.4f rad/s, Ibat mediu %.4f A, Udc %.2f ... %.2f V\n',w(end),mean(out.ibat.Data),min(bus),max(bus));
assert(all(isfinite(w)) && w(end)>0.1,'Sens de rotație sau regulator incorect.');
assert(all(isfinite(bus)) && min(bus)>0.85*p.bus && max(bus)<1.15*p.bus,'Tensiune DC în afara toleranței de test.');
end
