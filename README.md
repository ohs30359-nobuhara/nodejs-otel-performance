## How to Use

```
docker compose up --build
```

access
http://localhost:3000/


metrics check
http://localhost:9090/query


Attack
```
npx autocannon -c 30 -d 60 http://localhost:3000/light
npx autocannon -c 30 -d 60 http://localhost:3000/heavy
```

PromQL
```
# memory 
node_nodejs_heap_size_used_bytes{job="node-app"}

# cpu
rate(node_process_cpu_seconds_total{job="node-app"}[1m])


# eventloop
node_nodejs_eventloop_lag_seconds{job="node-app"}
```

check URL
http://localhost:9090/query?g0.expr=node_nodejs_heap_size_used_bytes%7Bjob%3D%22node-app%22%7D&g0.show_tree=0&g0.tab=graph&g0.range_input=1h&g0.res_type=auto&g0.res_density=medium&g0.display_mode=lines&g0.show_exemplars=0&g1.expr=rate%28node_process_cpu_seconds_total%7Bjob%3D%22node-app%22%7D%5B1m%5D%29&g1.show_tree=0&g1.tab=graph&g1.range_input=1h&g1.res_type=auto&g1.res_density=medium&g1.display_mode=lines&g1.show_exemplars=0&g2.expr=node_nodejs_eventloop_lag_seconds%7Bjob%3D%22node-app%22%7D&g2.show_tree=0&g2.tab=graph&g2.range_input=1h&g2.res_type=auto&g2.res_density=medium&g2.display_mode=lines&g2.show_exemplars=0