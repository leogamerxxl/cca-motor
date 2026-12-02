function sonda2()
% Sonda 8: Drive Cycle Source — ordinea parametrilor, spațiul de lucru și formatul datelor.
load_system('autolibshared'); lib = 'autolibshared/Drive Cycle Source';
w = which('autosharedicon'); fprintf('autosharedicon: %s\n', w);
prof = [0 0; 1.8 50; 3.8 50; 5.6 0; 6.6 0];
fmts = {'ts', timeseries(prof(:,2),prof(:,1)); 'arr', prof; 'st', struct('time',prof(:,1),'signals',struct('values',prof(:,2)))};
k = 0;
for where = {'model','base'}
    for f = 1:size(fmts,1)
        for expr = {'var','p.var'}
            k = k + 1; m = sprintf('dc%d',k); new_system(m);
            val = fmts{f,2}; if strcmp(expr{1},'p.var'), val = struct('var',val); nm = 'p'; ex = 'p.var'; else, nm = 'var'; ex = 'var'; end
            if strcmp(where{1},'model'), assignin(get_param(m,'ModelWorkspace'),nm,val); else, assignin('base',nm,val); end
            try
                add_block(lib,[m '/D']);
                set_param([m '/D'],'wsVar',ex,'srcUnit','km/h','outUnit','m/s','dt','1e-4');
                set_param([m '/D'],'cycleVar','Workspace variable');
                add_block('simulink/Sinks/To Workspace',[m '/T'],'VariableName','v','SaveFormat','Array');
                add_line(m,'D/1','T/1'); set_param(m,'StopTime','4','Solver','FixedStepDiscrete','FixedStep','1e-4');
                o = sim(m,'ReturnWorkspaceOutputs','on'); v = o.get('v');
                fprintf('%-5s %-4s %-6s OK  v(2 s) = %.3f m/s (aștept %.3f)\n', where{1}, fmts{f,1}, ex, v(round(2/1e-4)+1), 50/3.6);
            catch e
                c = e; while ~isempty(c.cause), c = c.cause{1}; end
                fprintf('%-5s %-4s %-6s EȘEC %s | %s\n', where{1}, fmts{f,1}, ex, c.identifier, regexprep(c.message,'\s+',' '));
            end
            if strcmp(where{1},'base'), evalin('base',['clear ' nm]); end
            close_system(m,0);
        end
    end
end
end
