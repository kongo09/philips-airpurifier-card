# The test Home Assistant: the official image plus a stand-in for the aioairctrl
# library (see aioairctrl/__init__.py). It is installed under the name and
# version the integration requires, so Home Assistant considers the requirement
# met and never downloads the real library. The integration itself runs
# unchanged.
FROM ghcr.io/home-assistant/home-assistant:stable

COPY aioairctrl /tmp/aioairctrl
RUN set -e; \
    site="$(python3 -c 'import site; print(site.getsitepackages()[0])')"; \
    rm -rf "$site/aioairctrl" "$site"/aioairctrl-*.dist-info; \
    cp -r /tmp/aioairctrl "$site/aioairctrl"; \
    mkdir "$site/aioairctrl-0.3.1.dist-info"; \
    printf 'Metadata-Version: 2.1\nName: aioairctrl\nVersion: 0.3.1\nSummary: Stand-in for tests\n' \
      > "$site/aioairctrl-0.3.1.dist-info/METADATA"; \
    printf 'stand-in\n' > "$site/aioairctrl-0.3.1.dist-info/INSTALLER"; \
    : > "$site/aioairctrl-0.3.1.dist-info/RECORD"; \
    rm -rf /tmp/aioairctrl
