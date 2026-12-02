function verifica_tractiune
% Verifică separat cele două circuite fizice în MATLAB/Simulink R2023b.
failures={};
for f={@test_incarcator,@test_vehicul}
    try, f{1}();
    catch err, disp(getReport(err,'extended','hyperlinks','off')); failures{end+1}=err.message; end %#ok<AGROW>
end
assert(isempty(failures),'Teste eșuate: %s',strjoin(failures,' / '));
end

function test_incarcator
[mdl,p]=model_tractiune([],'incarcator');
out=sim(mdl); idx=out.ichg.Time>0.08; I=mean(out.ichg.Data(idx));
fprintf('CC: %.3f A (referință %.3f A), U=%.2f V\n',I,p.chargeCC,mean(out.uchg.Data(idx)));
assert(abs(I-p.chargeCC)<0.12*p.chargeCC && out.soc.Data(end)>out.soc.Data(1));
end

function test_vehicul
[mdl,p]=model_tractiune();
out=sim(mdl);
r=raport_tractiune(out,p,fullfile(fileparts(mfilename('fullpath')),'rezultate'));
assert(r.vmax_kmh>47 && r.vmax_kmh<53 && abs(r.vfinal_kmh)<1,'Urmărire viteză P3.');
assert(r.Udc_range_V(1)>0.88*p.bus && r.Udc_range_V(2)<1.12*p.bus,'Tensiune DC.');
assert(r.Icel_range_A(1)>-25 && r.Icel_range_A(2)<60,'Curent P50B.');
assert(r.charge_during_braking_Wh>1 && r.E_discharge_Wh>r.E_charge_Wh,'Sensul energiei la borne.');
assert(abs(r.soc_coulomb_error)<2e-5,'Bilanțul de sarcină al bateriei.');
for k=1:p.N
    abc=squeeze(out.get(sprintf('iabc%d',k)).Data);
    if size(abc,1)==3, abc=abc.'; end
    assert(size(abc,2)==3 && all(isfinite(abc),'all') && max(abs(sum(abc,2)))<0.1,'Curenți de fază.');
end
end
