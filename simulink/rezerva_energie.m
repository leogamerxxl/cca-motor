function f = rezerva_energie(soc, soc_bp, ocv)
%REZERVA_ENERGIE Partea din energia bateriei care rămâne la starea de încărcare soc (0…1):
%     f = ∫_0^soc OCV dq / ∫_0^1 OCV dq,   OCV(SOC) liniară pe porțiuni între punctele (soc_bp, ocv),
%   ca tabelul blocului Datasheet Battery din model_vehicul. Cerința de 30 % din P3 este o rezervă de energie
%   (W_bat = W_stocată/(1 - 0,3)), deci se compară cu f, nu cu SOC-ul rămas: la SOC mic tensiunea celulei este mică
%   și fiecare Ah conține mai puțină energie. Geamănul Python: simulink/stare_ci.py, rezerva_energie().
soc_bp = soc_bp(:)';  ocv = ocv(:)';
E = [0 cumsum(diff(soc_bp) .* (ocv(1:end-1) + ocv(2:end)) / 2)];   % energia relativă cumulată la puncte
f = zeros(size(soc));
for q = 1:numel(soc)
    s = min(max(soc(q), soc_bp(1)), soc_bp(end));
    k = find(soc_bp <= s, 1, 'last');  k = min(k, numel(soc_bp) - 1);
    u = ocv(k) + (ocv(k+1) - ocv(k)) * (s - soc_bp(k)) / (soc_bp(k+1) - soc_bp(k));
    f(q) = (E(k) + (ocv(k) + u) / 2 * (s - soc_bp(k))) / E(end);
end
end
